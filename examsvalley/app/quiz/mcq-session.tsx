import React, { useEffect, useMemo, useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  Platform, ActivityIndicator, TextInput, Alert, Modal,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { Colors } from '@/constants/colors';
import { api, McqQuestion, AnswerResult } from '@/lib/api';

type AnswerResults = Record<string, AnswerResult>;

export default function McqSessionScreen() {
  const { sessionId, questions: questionsJson } = useLocalSearchParams<{ sessionId: string; questions: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();

  const questions = useMemo<McqQuestion[]>(() => {
    try {
      return JSON.parse(questionsJson || '[]');
    } catch {
      return [];
    }
  }, [questionsJson]);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [answerResults, setAnswerResults] = useState<AnswerResults>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [timeSpent, setTimeSpent] = useState(0);
  const [completionSummary, setCompletionSummary] = useState<{
    totalQuestions: number;
    correctCount: number;
    incorrectCount: number;
    score: number;
  } | null>(null);

  useEffect(() => {
    if (submitted) return;
    const timer = setInterval(() => setTimeSpent(t => t + 1), 1000);
    return () => clearInterval(timer);
  }, [submitted]);

  const answeredCount = Object.keys(selectedAnswers).length;
  const correctCount = Object.values(answerResults).filter(result => result.isCorrect).length;
  const incorrectCount = submitted ? questions.length - correctCount : 0;
  const score = questions.length > 0 ? Math.round((correctCount / questions.length) * 100) : 0;

  const filteredQuestions = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return questions;
    return questions.filter(question =>
      question.questionText.toLowerCase().includes(query) ||
      question.options.some(option => option.text.toLowerCase().includes(query))
    );
  }, [questions, searchQuery]);

  const formatTime = (seconds: number) =>
    `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`;

  function handleSelect(questionId: string, optionIndex: number) {
    if (submitted || submitting) return;
    Haptics.selectionAsync();
    setSelectedAnswers(prev => ({
      ...prev,
      [questionId]: optionIndex,
    }));
  }

  async function handleSubmit() {
    if (!sessionId) {
      Alert.alert('Session Error', 'This question bank session could not be found.');
      return;
    }

    if (answeredCount < questions.length) {
      Alert.alert(
        'Finish All Questions',
        `You have answered ${answeredCount} of ${questions.length}. Complete the remaining questions before checking.`
      );
      return;
    }

    setSubmitting(true);
    try {
      const resultsMap: AnswerResults = {};

      for (const question of questions) {
        const selectedOptionIndex = selectedAnswers[question.id];
        resultsMap[question.id] = await api.post<AnswerResult>(`/api/mcq/sessions/${sessionId}/answer`, {
          questionId: question.id,
          selectedOptionIndex,
        });
      }

      const finalCorrect = Object.values(resultsMap).filter(result => result.isCorrect).length;
      const finalScore = Math.round((finalCorrect / questions.length) * 100);

      await api.post(`/api/mcq/sessions/${sessionId}/complete`, {});

      setAnswerResults(resultsMap);
      setSubmitted(true);
      setCompletionSummary({
        totalQuestions: questions.length,
        correctCount: finalCorrect,
        incorrectCount: questions.length - finalCorrect,
        score: finalScore,
      });
      queryClient.invalidateQueries({ queryKey: ['mcq-sessions'] });
      queryClient.invalidateQueries({ queryKey: ['user-stats'] });
    } catch (error: any) {
      Alert.alert('Check Failed', error?.message || 'Could not check your answers. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  if (questions.length === 0) {
    return (
      <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 0), justifyContent: 'center', alignItems: 'center', padding: 32 }]}>
        <Ionicons name="alert-circle-outline" size={56} color={Colors.accentError} />
        <Text style={[styles.errorTitle, { marginTop: 16 }]}>No questions available</Text>
        <Text style={styles.errorDesc}>
          There are no questions for this subject yet. Please go back and try a different subject.
        </Text>
        <TouchableOpacity style={styles.doneBtn} onPress={() => router.back()} activeOpacity={0.85}>
          <Text style={styles.doneBtnText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 0) }]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color={Colors.onSurfaceVariant} />
        </TouchableOpacity>
        <View style={styles.headerTitleWrap}>
          <Text style={styles.headerTitle}>Question Bank MCQs</Text>
          <Text style={styles.headerSubtitle}>Final check mode</Text>
        </View>
        <View style={styles.timerBadge}>
          <Ionicons name="timer-outline" size={14} color={Colors.accentWarning} />
          <Text style={styles.timerText}>{formatTime(timeSpent)}</Text>
        </View>
      </View>

      <View style={styles.trackerBar}>
        <Text style={styles.trackerText}>
          Progress: <Text style={styles.trackerStrong}>{answeredCount}/{questions.length}</Text>
        </Text>
        {submitted ? (
          <View style={styles.scoreBadges}>
            <View style={[styles.scoreBadge, { backgroundColor: Colors.accentSuccess + '20' }]}>
              <Ionicons name="checkmark-circle" size={13} color={Colors.accentSuccess} />
              <Text style={[styles.scoreBadgeText, { color: Colors.accentSuccess }]}>{correctCount}</Text>
            </View>
            <View style={[styles.scoreBadge, { backgroundColor: Colors.accentError + '20' }]}>
              <Ionicons name="close-circle" size={13} color={Colors.accentError} />
              <Text style={[styles.scoreBadgeText, { color: Colors.accentError }]}>{incorrectCount}</Text>
            </View>
          </View>
        ) : (
          <View style={styles.finalCheckBadge}>
            <Ionicons name="lock-closed-outline" size={13} color={Colors.primary} />
            <Text style={styles.finalCheckBadgeText}>Checked at end</Text>
          </View>
        )}
      </View>

      <View style={styles.searchContainer}>
        <Ionicons name="search" size={16} color={Colors.outline} style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search questions in this bank..."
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

      <ScrollView style={styles.scrollArea} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {filteredQuestions.length === 0 ? (
          <Text style={styles.noResults}>No questions match your search query.</Text>
        ) : (
          filteredQuestions.map((question, questionIndex) => {
            const selectedIdx = selectedAnswers[question.id];
            const result = answerResults[question.id];
            const isAnswered = selectedIdx !== undefined;

            return (
              <View key={question.id} style={styles.questionCard}>
                <View style={styles.questionMetaHeader}>
                  <Text style={styles.qNumber}>Question {question.questionNumber || questionIndex + 1}</Text>
                  {question.difficulty && (
                    <View style={styles.metaBadge}>
                      <Text style={styles.metaBadgeText}>{question.difficulty.toUpperCase()}</Text>
                    </View>
                  )}
                </View>

                <Text style={styles.questionText}>{question.questionText}</Text>

                <View style={styles.optionsContainer}>
                  {question.options.map((option, optionIndex) => {
                    const isSelected = selectedIdx === optionIndex;
                    const isCorrect = submitted && result?.correctOptionIndex === optionIndex;
                    const isWrong = submitted && isSelected && !result?.isCorrect;

                    let cardStyle: any[] = [styles.optionCard];
                    let labelStyle: any[] = [styles.optionLabel];
                    let labelTextStyle: any[] = [styles.optionLabelText];
                    let optionTextStyle: any[] = [styles.optionText];

                    if (submitted) {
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
                    } else if (isSelected) {
                      cardStyle.push(styles.optionSelected);
                      labelStyle.push({ backgroundColor: Colors.primary, borderColor: Colors.primary });
                      labelTextStyle.push({ color: Colors.onPrimary });
                      optionTextStyle.push({ color: Colors.primary, fontFamily: 'SourceSans3_600SemiBold' });
                    }

                    return (
                      <TouchableOpacity
                        key={optionIndex}
                        style={cardStyle}
                        activeOpacity={submitted ? 1 : 0.8}
                        onPress={() => handleSelect(question.id, optionIndex)}
                        disabled={submitted || submitting}
                      >
                        <View style={labelStyle}>
                          <Text style={labelTextStyle}>{String.fromCharCode(65 + optionIndex)}</Text>
                        </View>
                        <Text style={optionTextStyle}>{option.text}</Text>
                        {submitted && isCorrect && (
                          <Ionicons name="checkmark" size={16} color={Colors.accentSuccess} style={{ marginLeft: 'auto' }} />
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {submitted && result && (
                  <View style={[
                    styles.explanationCard,
                    result.isCorrect ? styles.explanationCorrect : styles.explanationWrong,
                  ]}>
                    <View style={styles.explanationHeader}>
                      <Ionicons
                        name={result.isCorrect ? 'checkmark-circle' : 'close-circle'}
                        size={16}
                        color={result.isCorrect ? Colors.accentSuccess : Colors.accentError}
                      />
                      <Text style={[
                        styles.explanationTitle,
                        { color: result.isCorrect ? Colors.accentSuccess : Colors.accentError },
                      ]}>
                        {result.isCorrect ? 'Correct Answer' : 'Needs Review'}
                      </Text>
                    </View>
                    <Text style={styles.explanationText}>
                      {result.explanation || `The correct answer is Option ${String.fromCharCode(65 + result.correctOptionIndex)}.`}
                    </Text>
                  </View>
                )}
              </View>
            );
          })
        )}
      </ScrollView>

      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + (Platform.OS === 'web' ? 24 : 8) }]}>
        {submitted ? (
          <>
            <View style={[styles.resultBadge, { backgroundColor: score >= 70 ? Colors.accentSuccess + '18' : Colors.accentWarning + '18' }]}>
              <Ionicons name="trophy-outline" size={20} color={score >= 70 ? Colors.accentSuccess : Colors.accentWarning} />
              <Text style={[styles.resultBadgeText, { color: score >= 70 ? Colors.accentSuccess : Colors.accentWarning }]}>
                {score}% Score
              </Text>
            </View>
            <TouchableOpacity style={styles.primaryBtn} onPress={() => router.push('/(tabs)/results')} activeOpacity={0.85}>
              <Text style={styles.primaryBtnText}>View Results</Text>
              <Ionicons name="arrow-forward" size={18} color={Colors.onPrimary} />
            </TouchableOpacity>
          </>
        ) : (
          <>
            <View style={styles.summaryWrap}>
              <Text style={styles.summaryText}>{questions.length} questions</Text>
              <Text style={styles.summaryText}>{answeredCount} answered</Text>
            </View>
            <TouchableOpacity
              style={[styles.primaryBtn, (answeredCount < questions.length || submitting) && styles.primaryBtnDisabled]}
              onPress={handleSubmit}
              disabled={answeredCount < questions.length || submitting}
              activeOpacity={0.85}
            >
              {submitting ? (
                <ActivityIndicator color={Colors.onPrimary} />
              ) : (
                <>
                  <Text style={styles.primaryBtnText}>Check Answers</Text>
                  <Ionicons name="checkmark" size={18} color={Colors.onPrimary} />
                </>
              )}
            </TouchableOpacity>
          </>
        )}
      </View>

      <Modal visible={!!completionSummary} transparent animationType="fade" onRequestClose={() => setCompletionSummary(null)}>
        <View style={styles.completionBackdrop}>
          <View style={styles.completionSheet}>
            <View style={styles.completionIcon}>
              <Ionicons name="trophy-outline" size={26} color={Colors.onPrimary} />
            </View>
            <Text style={styles.completionTitle}>Question bank checked</Text>
            <Text style={styles.completionSubtitle}>
              Your full set was checked at the end and saved to your results.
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
              {completionSummary?.totalQuestions ?? 0} questions saved to your profile stats.
            </Text>

            <View style={styles.completionActions}>
              <TouchableOpacity
                style={[styles.completionButton, styles.completionButtonSecondary]}
                onPress={() => setCompletionSummary(null)}
                activeOpacity={0.82}
              >
                <Text style={styles.completionButtonSecondaryText}>Review Here</Text>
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
  timerBadge: {
    minWidth: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
  },
  timerText: { fontSize: 12, fontFamily: 'SourceSans3_600SemiBold', color: Colors.accentWarning },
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
  trackerStrong: { fontFamily: 'Lexend_600SemiBold' },
  finalCheckBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Colors.radiusFull,
    backgroundColor: Colors.primary + '12',
  },
  finalCheckBadgeText: { fontSize: 11, fontFamily: 'SourceSans3_600SemiBold', color: Colors.primary },
  scoreBadges: { flexDirection: 'row', gap: 8 },
  scoreBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Colors.radiusFull,
  },
  scoreBadgeText: { fontSize: 11, fontFamily: 'Lexend_600SemiBold' },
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
  searchIcon: { marginRight: 6 },
  searchInput: {
    flex: 1,
    fontSize: 13,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.onSurface,
  },
  scrollArea: { flex: 1 },
  scrollContent: { padding: 12, paddingBottom: 120 },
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
    backgroundColor: Colors.primary + '12',
  },
  metaBadgeText: {
    fontSize: 9,
    fontFamily: 'Lexend_700Bold',
    color: Colors.primary,
  },
  questionText: {
    fontSize: 16,
    fontFamily: 'Lexend_600SemiBold',
    color: Colors.textPrimary,
    lineHeight: 24,
    marginBottom: 18,
  },
  optionsContainer: { gap: 10, marginBottom: 12 },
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
  optionSelected: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primary + '0A',
  },
  optionDimmed: { opacity: 0.6 },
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
    marginTop: 2,
  },
  explanationCorrect: {
    backgroundColor: Colors.accentSuccess + '0D',
    borderColor: Colors.accentSuccess + '30',
  },
  explanationWrong: {
    backgroundColor: Colors.accentError + '0D',
    borderColor: Colors.accentError + '30',
  },
  explanationHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  explanationTitle: { fontSize: 13, fontFamily: 'Lexend_600SemiBold' },
  explanationText: {
    fontSize: 13,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.textPrimary,
    lineHeight: 19,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.borderSubtle,
  },
  summaryWrap: { flex: 1, gap: 2 },
  summaryText: { fontSize: 12, fontFamily: 'SourceSans3_600SemiBold', color: Colors.textSecondary },
  primaryBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: Colors.radiusMd,
    backgroundColor: Colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnDisabled: { opacity: 0.5 },
  primaryBtnText: { fontSize: 15, fontFamily: 'Lexend_600SemiBold', color: Colors.onPrimary },
  resultBadge: {
    flex: 0.75,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
    borderRadius: Colors.radiusMd,
  },
  resultBadgeText: { fontSize: 14, fontFamily: 'SourceSans3_600SemiBold' },
  errorTitle: {
    fontSize: 18,
    fontFamily: 'Lexend_700Bold',
    color: Colors.textPrimary,
  },
  errorDesc: {
    fontSize: 14,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginTop: 8,
    marginBottom: 24,
  },
  doneBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Colors.radiusMd,
    height: 50,
    minWidth: 160,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneBtnText: { fontSize: 16, fontFamily: 'Lexend_600SemiBold', color: Colors.onPrimary },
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
});
