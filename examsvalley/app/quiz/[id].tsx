import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  Platform, Animated, ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useQuery } from '@tanstack/react-query';
import { Colors } from '@/constants/colors';
import { api, Quiz, QuizQuestion } from '@/lib/api';

function normalizeOption(opt: unknown): string {
  if (typeof opt === 'string') return opt;
  if (opt && typeof opt === 'object') {
    const o = opt as Record<string, unknown>;
    if (typeof o.text === 'string') return o.text;
    if (typeof o.label === 'string') return o.label;
  }
  return String(opt ?? '');
}

export default function QuizScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const { data: quiz, isLoading: quizLoading, error: quizError } = useQuery<Quiz>({
    queryKey: ['quiz', id],
    queryFn: () => api.get<Quiz>(`/api/quizzes/${id}`),
    enabled: !!id,
  });

  const { data: questions = [], isLoading: questionsLoading } = useQuery<QuizQuestion[]>({
    queryKey: ['quiz-questions', id],
    queryFn: () => api.get<QuizQuestion[]>(`/api/quizzes/${id}/questions`),
    enabled: !!id,
  });

  const isLoading = quizLoading || questionsLoading;

  const [currentIdx, setCurrentIdx] = useState(0);
  const [selected, setSelected] = useState<Record<string, number>>({});
  const [showResult, setShowResult] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [flagged, setFlagged] = useState<Set<string>>(new Set());
  const initialSeconds = ((quiz?.duration ?? quiz?.timeLimit ?? 10) * 60);
  const [timeLeft, setTimeLeft] = useState(initialSeconds);
  const progressAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (quiz) {
      setTimeLeft((quiz.duration ?? quiz.timeLimit ?? 10) * 60);
    }
  }, [quiz?.id]);

  const sortedQuestions = [...questions].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const current = sortedQuestions[currentIdx];
  const progress = sortedQuestions.length > 0 ? (currentIdx + 1) / sortedQuestions.length : 0;

  useEffect(() => {
    Animated.timing(progressAnim, {
      toValue: progress,
      duration: 300,
      useNativeDriver: false,
    }).start();
  }, [currentIdx]);

  useEffect(() => {
    if (showResult || sortedQuestions.length === 0) return;
    const timer = setInterval(() => {
      setTimeLeft(t => {
        if (t <= 1) { clearInterval(timer); setShowResult(true); return 0; }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [showResult, sortedQuestions.length]);

  const formatTime = (s: number) =>
    `${Math.floor(s / 60).toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`;

  function selectOption(idx: number) {
    if (!current) return;
    Haptics.selectionAsync();
    setSelected(prev => ({ ...prev, [current.id]: idx }));
  }

  function toggleFlag() {
    if (!current) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setFlagged(prev => {
      const next = new Set(prev);
      if (next.has(current.id)) next.delete(current.id);
      else next.add(current.id);
      return next;
    });
  }

  useEffect(() => {
    if (showResult && sortedQuestions.length > 0) {
      const saveAttempt = async () => {
        try {
          setSaving(true);
          const totalMarks = sortedQuestions.reduce((a: number, q: QuizQuestion) => a + (q.marks ?? 1), 0);
          const earnedMarks = sortedQuestions.reduce((a: number, q: QuizQuestion) => a + (selected[q.id] === q.correctOptionIndex ? (q.marks ?? 1) : 0), 0);
          const score = totalMarks > 0 ? Math.round((earnedMarks / totalMarks) * 100) : 0;

          await api.post(`/api/quizzes/${id}/attempts`, {
            score,
            totalMarks,
            answers: sortedQuestions.map(q => selected[q.id] !== undefined ? String(selected[q.id]) : null),
            duration: initialSeconds - timeLeft,
            startedAt: new Date(Date.now() - (initialSeconds - timeLeft) * 1000).toISOString(),
          });
        } catch (err: any) {
          console.error('Failed to save quiz attempt:', err);
          setSaveError('Progress not saved');
        } finally {
          setSaving(false);
        }
      };
      saveAttempt();
    }
  }, [showResult]);

  function goNext() {
    if (currentIdx < sortedQuestions.length - 1) {
      setCurrentIdx(i => i + 1);
    } else {
      setShowResult(true);
    }
  }

  function goPrev() {
    if (currentIdx > 0) setCurrentIdx(i => i - 1);
  }

  if (isLoading) {
    return (
      <View style={[styles.container, styles.centered, { paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 0) }]}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={styles.loadingText}>Loading quiz...</Text>
      </View>
    );
  }

  if (quizError || !quiz) {
    return (
      <View style={[styles.container, styles.centered, { paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 0) }]}>
        <Ionicons name="alert-circle-outline" size={52} color={Colors.accentError} />
        <Text style={styles.emptyTitle}>Quiz Not Found</Text>
        <Text style={styles.emptyDesc}>This quiz could not be loaded. Please try again.</Text>
        <TouchableOpacity style={styles.backBtnLg} onPress={() => router.back()}>
          <Text style={styles.backBtnLgText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (sortedQuestions.length === 0) {
    return (
      <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 0) }]}>
        <View style={styles.quizHeader}>
          <TouchableOpacity style={styles.headerBtn} onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={22} color={Colors.onSurfaceVariant} />
          </TouchableOpacity>
          <Text style={styles.quizHeaderTitle} numberOfLines={1}>{quiz.title}</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={[styles.centered, { flex: 1 }]}>
          <Ionicons name="document-text-outline" size={64} color={Colors.outlineVariant} />
          <Text style={styles.emptyTitle}>No Questions Yet</Text>
          <Text style={styles.emptyDesc}>
            This quiz doesn't have any questions added yet. Check back later or try MCQ Practice instead.
          </Text>
          <TouchableOpacity style={styles.backBtnLg} onPress={() => router.push('/quiz/mcq')}>
            <Ionicons name="flash-outline" size={16} color={Colors.onPrimary} />
            <Text style={styles.backBtnLgText}>Try MCQ Practice</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.outlineBtn} onPress={() => router.back()}>
            <Text style={styles.outlineBtnText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  if (showResult) {
    const correct = sortedQuestions.filter(q => selected[q.id] === q.correctOptionIndex).length;
    const score = Math.round((correct / sortedQuestions.length) * 100);
    const grade = score >= 90 ? 'A' : score >= 80 ? 'B+' : score >= 70 ? 'B' : score >= 60 ? 'C' : 'F';
    const gradeColor = score >= 80 ? Colors.accentSuccess : score >= 60 ? Colors.accentWarning : Colors.accentError;

    return (
      <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 0) }]}>
        <ScrollView contentContainerStyle={[styles.resultPage, { paddingBottom: insets.bottom + (Platform.OS === 'web' ? 34 : 20) }]}>
          <View style={styles.resultHero}>
            <View style={[styles.resultCircle, { borderColor: gradeColor }]}>
              <Text style={[styles.resultGrade, { color: gradeColor }]}>{grade}</Text>
              <Text style={[styles.resultPct, { color: gradeColor }]}>{score}%</Text>
            </View>
            <Text style={styles.resultTitle}>Quiz Complete!</Text>
            <Text style={styles.resultSubtitle}>{quiz.title}</Text>
            {saving && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 }}>
                <ActivityIndicator size="small" color={Colors.primary} />
                <Text style={{ fontSize: 12, color: Colors.outline, fontFamily: 'SourceSans3_400Regular' }}>Saving progress...</Text>
              </View>
            )}
            {saveError && (
              <Text style={{ fontSize: 12, color: Colors.accentError, fontFamily: 'SourceSans3_400Regular', marginTop: 8 }}>{saveError}</Text>
            )}
          </View>
          <View style={styles.resultStats}>
            <View style={styles.resStat}>
              <Ionicons name="checkmark-circle" size={24} color={Colors.accentSuccess} />
              <Text style={styles.resStatNum}>{correct}</Text>
              <Text style={styles.resStatLbl}>Correct</Text>
            </View>
            <View style={styles.resStat}>
              <Ionicons name="close-circle" size={24} color={Colors.accentError} />
              <Text style={styles.resStatNum}>{sortedQuestions.length - correct}</Text>
              <Text style={styles.resStatLbl}>Incorrect</Text>
            </View>
            <View style={styles.resStat}>
              <Ionicons name="time" size={24} color={Colors.primary} />
              <Text style={styles.resStatNum}>{formatTime(initialSeconds - timeLeft)}</Text>
              <Text style={styles.resStatLbl}>Time</Text>
            </View>
          </View>
          <Text style={styles.reviewTitle}>Answer Review</Text>
          {sortedQuestions.map((q, qi) => (
            <View key={q.id} style={styles.reviewCard}>
              <View style={styles.reviewQHeader}>
                <Text style={styles.reviewQNum}>Q{qi + 1}</Text>
                {selected[q.id] === q.correctOptionIndex ? (
                  <Ionicons name="checkmark-circle" size={20} color={Colors.accentSuccess} />
                ) : (
                  <Ionicons name="close-circle" size={20} color={Colors.accentError} />
                )}
              </View>
              <Text style={styles.reviewQText}>{q.questionText}</Text>
              {(q.options || []).map((opt, oi) => {
                const optText = normalizeOption(opt);
                return (
                  <View key={oi} style={[
                    styles.reviewOption,
                    oi === q.correctOptionIndex && { backgroundColor: Colors.accentSuccess + '18', borderColor: Colors.accentSuccess },
                    selected[q.id] === oi && oi !== q.correctOptionIndex && { backgroundColor: Colors.accentError + '18', borderColor: Colors.accentError },
                  ]}>
                    <Text style={[
                      styles.reviewOptionText,
                      oi === q.correctOptionIndex && { color: Colors.accentSuccess },
                      selected[q.id] === oi && oi !== q.correctOptionIndex && { color: Colors.accentError },
                    ]}>{optText}</Text>
                    {oi === q.correctOptionIndex && <Ionicons name="checkmark" size={14} color={Colors.accentSuccess} />}
                  </View>
                );
              })}
              {q.explanation ? (
                <View style={styles.explanationBox}>
                  <Ionicons name="bulb-outline" size={14} color={Colors.primary} />
                  <Text style={styles.explanationText}>{q.explanation}</Text>
                </View>
              ) : null}
            </View>
          ))}
          <TouchableOpacity style={styles.doneBtn} onPress={() => router.back()}>
            <Text style={styles.doneBtnText}>Done</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    );
  }

  if (!current) return null;

  return (
    <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 0) }]}>
      <View style={styles.quizHeader}>
        <TouchableOpacity style={styles.headerBtn} onPress={() => router.back()}>
          <Ionicons name="close" size={22} color={Colors.onSurfaceVariant} />
        </TouchableOpacity>
        <View style={styles.progressSection}>
          <View style={styles.progressInfo}>
            <Text style={styles.progressText}>Question {currentIdx + 1} of {sortedQuestions.length}</Text>
            <View style={styles.timerBadge}>
              <Ionicons name="timer-outline" size={13} color={Colors.accentWarning} />
              <Text style={[styles.timerText, timeLeft < 60 && { color: Colors.accentError }]}>{formatTime(timeLeft)}</Text>
            </View>
          </View>
          <View style={styles.progressTrack}>
            <Animated.View
              style={[styles.progressFill, {
                width: progressAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
              }]}
            />
          </View>
        </View>
        <TouchableOpacity style={styles.headerBtn} onPress={toggleFlag}>
          <Ionicons
            name={flagged.has(current.id) ? 'flag' : 'flag-outline'}
            size={20}
            color={flagged.has(current.id) ? Colors.accentWarning : Colors.onSurfaceVariant}
          />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.marksBadge}>
          <Text style={styles.marksText}>{current.marks ?? 1} mark{(current.marks ?? 1) !== 1 ? 's' : ''}</Text>
        </View>
        <Text style={styles.questionText}>{current.questionText}</Text>

        {(current.options || []).map((option, oi) => {
          const isSelected = selected[current.id] === oi;
          const displayText = normalizeOption(option);
          return (
            <TouchableOpacity
              key={oi}
              style={[styles.optionCard, isSelected && styles.optionCardSelected]}
              onPress={() => selectOption(oi)}
              activeOpacity={0.8}
            >
              <View style={[styles.optionLabel, isSelected && styles.optionLabelSelected]}>
                <Text style={[styles.optionLabelText, isSelected && { color: Colors.onPrimary }]}>
                  {String.fromCharCode(65 + oi)}
                </Text>
              </View>
              <Text style={[styles.optionText, isSelected && styles.optionTextSelected]}>{displayText}</Text>
              {isSelected && <View style={styles.optionHighlight} />}
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <View style={[styles.bottomNav, { paddingBottom: insets.bottom + (Platform.OS === 'web' ? 34 : 8) }]}>
        <TouchableOpacity
          style={[styles.navBtn, styles.navBtnSecondary, currentIdx === 0 && { opacity: 0.4 }]}
          onPress={goPrev}
          disabled={currentIdx === 0}
        >
          <Ionicons name="arrow-back" size={18} color={Colors.textSecondary} />
          <Text style={styles.navBtnTextSecondary}>Previous</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navBtn} onPress={goNext} activeOpacity={0.85}>
          <Text style={styles.navBtnText}>
            {currentIdx === sortedQuestions.length - 1 ? 'Finish' : 'Next'}
          </Text>
          <Ionicons name={currentIdx === sortedQuestions.length - 1 ? 'checkmark' : 'arrow-forward'} size={18} color={Colors.onPrimary} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.surfaceBackground },
  centered: { alignItems: 'center', justifyContent: 'center', padding: 32 },
  loadingText: {
    marginTop: 16,
    fontSize: 15,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.textSecondary,
  },
  emptyTitle: {
    fontSize: 20,
    fontFamily: 'Lexend_700Bold',
    color: Colors.textPrimary,
    marginTop: 16,
    textAlign: 'center',
  },
  emptyDesc: {
    fontSize: 14,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.textSecondary,
    marginTop: 8,
    textAlign: 'center',
    lineHeight: 20,
  },
  backBtnLg: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 24,
    backgroundColor: Colors.primary,
    borderRadius: Colors.radiusMd,
    paddingHorizontal: 24,
    paddingVertical: 13,
  },
  backBtnLgText: { fontSize: 15, fontFamily: 'Lexend_600SemiBold', color: Colors.onPrimary },
  outlineBtn: {
    marginTop: 12,
    borderWidth: 1,
    borderColor: Colors.outline,
    borderRadius: Colors.radiusMd,
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  outlineBtnText: { fontSize: 15, fontFamily: 'Lexend_600SemiBold', color: Colors.onSurfaceVariant },
  quizHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderSubtle,
    gap: 8,
  },
  quizHeaderTitle: {
    flex: 1,
    fontSize: 16,
    fontFamily: 'Lexend_600SemiBold',
    color: Colors.textPrimary,
    textAlign: 'center',
  },
  headerBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  progressSection: { flex: 1, gap: 6 },
  progressInfo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  progressText: { fontSize: 12, fontFamily: 'SourceSans3_400Regular', color: Colors.onSurfaceVariant },
  timerBadge: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  timerText: { fontSize: 12, fontFamily: 'SourceSans3_600SemiBold', color: Colors.accentWarning },
  progressTrack: {
    height: 4,
    backgroundColor: Colors.surfaceContainerHighest,
    borderRadius: Colors.radiusFull,
    overflow: 'hidden',
  },
  progressFill: { height: 4, backgroundColor: Colors.primary, borderRadius: Colors.radiusFull },
  scrollArea: { flex: 1 },
  scrollContent: { padding: 20, paddingBottom: 32 },
  marksBadge: {
    alignSelf: 'flex-start',
    backgroundColor: Colors.primaryFixed,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Colors.radiusFull,
    marginBottom: 14,
  },
  marksText: { fontSize: 11, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onPrimaryFixed },
  questionText: {
    fontSize: 20,
    fontFamily: 'Lexend_700Bold',
    color: Colors.textPrimary,
    lineHeight: 30,
    marginBottom: 24,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.surfaceCard,
    borderRadius: Colors.radiusLg,
    borderWidth: 1.5,
    borderColor: Colors.borderSubtle,
    padding: 14,
    marginBottom: 10,
    overflow: 'hidden',
  },
  optionCardSelected: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryFixed + '30',
  },
  optionLabel: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: Colors.outline,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  optionLabelSelected: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  optionLabelText: {
    fontSize: 13,
    fontFamily: 'Lexend_600SemiBold',
    color: Colors.onSurfaceVariant,
  },
  optionHighlight: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
    backgroundColor: Colors.primary,
  },
  optionText: {
    flex: 1,
    fontSize: 15,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.onSurface,
    lineHeight: 22,
  },
  optionTextSelected: { color: Colors.primary, fontFamily: 'SourceSans3_600SemiBold' },
  bottomNav: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.borderSubtle,
  },
  navBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 48,
    borderRadius: Colors.radiusMd,
    backgroundColor: Colors.primary,
  },
  navBtnSecondary: {
    backgroundColor: Colors.surfaceContainerLow,
  },
  navBtnText: { fontSize: 15, fontFamily: 'Lexend_600SemiBold', color: Colors.onPrimary },
  navBtnTextSecondary: { fontSize: 15, fontFamily: 'Lexend_600SemiBold', color: Colors.textSecondary },
  resultPage: { padding: 20 },
  resultHero: { alignItems: 'center', paddingVertical: 28 },
  resultCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
    backgroundColor: Colors.surfaceCard,
  },
  resultGrade: { fontSize: 28, fontFamily: 'Lexend_700Bold' },
  resultPct: { fontSize: 16, fontFamily: 'Lexend_600SemiBold' },
  resultTitle: { fontSize: 24, fontFamily: 'Lexend_700Bold', color: Colors.textPrimary, marginBottom: 4 },
  resultSubtitle: { fontSize: 14, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  resultStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: Colors.surfaceCard,
    borderRadius: Colors.radiusLg,
    padding: 16,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  resStat: { alignItems: 'center', gap: 4 },
  resStatNum: { fontSize: 20, fontFamily: 'Lexend_700Bold', color: Colors.textPrimary },
  resStatLbl: { fontSize: 12, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  reviewTitle: { fontSize: 18, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary, marginBottom: 14 },
  reviewCard: {
    backgroundColor: Colors.surfaceCard,
    borderRadius: Colors.radiusMd,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  reviewQHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  reviewQNum: { fontSize: 12, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurfaceVariant },
  reviewQText: { fontSize: 14, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary, marginBottom: 10, lineHeight: 20 },
  reviewOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 10,
    borderRadius: Colors.radius,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    marginBottom: 6,
  },
  reviewOptionText: { flex: 1, fontSize: 13, fontFamily: 'SourceSans3_400Regular', color: Colors.onSurface, lineHeight: 18 },
  explanationBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginTop: 8,
    padding: 10,
    backgroundColor: Colors.primary + '10',
    borderRadius: Colors.radius,
  },
  explanationText: { flex: 1, fontSize: 12, fontFamily: 'SourceSans3_400Regular', color: Colors.primary, lineHeight: 18 },
  doneBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Colors.radiusMd,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  doneBtnText: { fontSize: 16, fontFamily: 'Lexend_600SemiBold', color: Colors.onPrimary },
});
