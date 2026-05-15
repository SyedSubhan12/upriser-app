import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  Platform, Animated, ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Colors } from '@/constants/colors';
import { api, McqQuestion, AnswerResult } from '@/lib/api';

export default function McqSessionScreen() {
  const { sessionId, questions: questionsJson } = useLocalSearchParams<{ sessionId: string; questions: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const questions: McqQuestion[] = JSON.parse(questionsJson || '[]');
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [answerResult, setAnswerResult] = useState<AnswerResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [results, setResults] = useState<{ question: McqQuestion; result: AnswerResult; selected: number }[]>([]);
  const [showReview, setShowReview] = useState(false);
  const [timeLeft, setTimeLeft] = useState(600);
  const progressAnim = useRef(new Animated.Value(0)).current;

  const current = questions[currentIdx];
  const progress = (currentIdx + 1) / questions.length;

  useEffect(() => {
    Animated.timing(progressAnim, { toValue: progress, duration: 300, useNativeDriver: false }).start();
  }, [currentIdx]);

  useEffect(() => {
    if (showReview) return;
    const timer = setInterval(() => {
      setTimeLeft(t => { if (t <= 1) { clearInterval(timer); return 0; } return t - 1; });
    }, 1000);
    return () => clearInterval(timer);
  }, [showReview]);

  const formatTime = (s: number) =>
    `${Math.floor(s / 60).toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`;

  async function handleSelect(idx: number) {
    if (answerResult || submitting) return;
    Haptics.selectionAsync();
    setSelected(idx);
    setSubmitting(true);
    try {
      const result = await api.post<AnswerResult>(`/api/mcq/sessions/${sessionId}/answer`, {
        questionId: current.id,
        selectedOptionIndex: idx,
      });
      setAnswerResult(result);
      setResults(prev => [...prev, { question: current, result, selected: idx }]);
    } catch {
      setAnswerResult({ isCorrect: false, correctOptionIndex: 0 });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleNext() {
    if (currentIdx < questions.length - 1) {
      setCurrentIdx(i => i + 1);
      setSelected(null);
      setAnswerResult(null);
    } else {
      try {
        await api.post(`/api/mcq/sessions/${sessionId}/complete`, {});
      } catch { }
      setShowReview(true);
    }
  }

  if (showReview) {
    const correct = results.filter(r => r.result.isCorrect).length;
    const score = Math.round((correct / questions.length) * 100);
    const grade = score >= 90 ? 'A' : score >= 80 ? 'B+' : score >= 70 ? 'B' : score >= 60 ? 'C' : 'F';
    const gradeColor = score >= 80 ? Colors.accentSuccess : score >= 60 ? Colors.accentWarning : Colors.accentError;

    return (
      <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 0) }]}>
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 40 }}>
          <View style={styles.resultHero}>
            <View style={[styles.resultCircle, { borderColor: gradeColor }]}>
              <Text style={[styles.resultGrade, { color: gradeColor }]}>{grade}</Text>
              <Text style={[styles.resultPct, { color: gradeColor }]}>{score}%</Text>
            </View>
            <Text style={styles.resultTitle}>Session Complete!</Text>
            <Text style={styles.resultSub}>MCQ Practice</Text>
          </View>
          <View style={styles.resultStats}>
            <View style={styles.resStat}>
              <Ionicons name="checkmark-circle" size={24} color={Colors.accentSuccess} />
              <Text style={styles.resStatNum}>{correct}</Text>
              <Text style={styles.resStatLbl}>Correct</Text>
            </View>
            <View style={styles.resStat}>
              <Ionicons name="close-circle" size={24} color={Colors.accentError} />
              <Text style={styles.resStatNum}>{questions.length - correct}</Text>
              <Text style={styles.resStatLbl}>Incorrect</Text>
            </View>
            <View style={styles.resStat}>
              <Ionicons name="time" size={24} color={Colors.primary} />
              <Text style={styles.resStatNum}>{formatTime(600 - timeLeft)}</Text>
              <Text style={styles.resStatLbl}>Time</Text>
            </View>
          </View>

          <Text style={styles.reviewTitle}>Answer Review</Text>
          {results.map(({ question, result, selected: sel }, i) => (
            <View key={question.id} style={styles.reviewCard}>
              <View style={styles.reviewQHeader}>
                <Text style={styles.reviewQNum}>Q{i + 1}</Text>
                {result.isCorrect
                  ? <Ionicons name="checkmark-circle" size={20} color={Colors.accentSuccess} />
                  : <Ionicons name="close-circle" size={20} color={Colors.accentError} />}
              </View>
              <Text style={styles.reviewQText}>{question.questionText}</Text>
              {question.options.map((opt, oi) => (
                <View key={oi} style={[
                  styles.reviewOption,
                  oi === result.correctOptionIndex && { backgroundColor: Colors.accentSuccess + '18', borderColor: Colors.accentSuccess },
                  sel === oi && oi !== result.correctOptionIndex && { backgroundColor: Colors.accentError + '18', borderColor: Colors.accentError },
                ]}>
                  <Text style={[
                    styles.reviewOptionText,
                    oi === result.correctOptionIndex && { color: Colors.accentSuccess },
                    sel === oi && oi !== result.correctOptionIndex && { color: Colors.accentError },
                  ]}>{opt.text}</Text>
                  {oi === result.correctOptionIndex && <Ionicons name="checkmark" size={14} color={Colors.accentSuccess} />}
                </View>
              ))}
              {result.explanation ? (
                <View style={styles.explanationBox}>
                  <Ionicons name="bulb-outline" size={14} color={Colors.primary} />
                  <Text style={styles.explanationText}>{result.explanation}</Text>
                </View>
              ) : null}
            </View>
          ))}

          <TouchableOpacity style={styles.doneBtn} onPress={() => router.replace('/(tabs)/practice')}>
            <Text style={styles.doneBtnText}>Done</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    );
  }

  if (questions.length === 0) {
    return (
      <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 0), alignItems: 'center', justifyContent: 'center', padding: 32 }]}>
        <Ionicons name="alert-circle-outline" size={56} color={Colors.accentError} />
        <Text style={{ fontSize: 20, fontFamily: 'Lexend_700Bold', color: Colors.textPrimary, marginTop: 16, textAlign: 'center' }}>No Questions Found</Text>
        <Text style={{ fontSize: 14, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary, marginTop: 8, textAlign: 'center', lineHeight: 20 }}>
          This subject has no questions yet. Please try a different subject.
        </Text>
        <TouchableOpacity
          style={{ marginTop: 24, backgroundColor: Colors.primary, borderRadius: 12, paddingHorizontal: 28, paddingVertical: 14 }}
          onPress={() => router.replace('/quiz/mcq')}
        >
          <Text style={{ color: Colors.onPrimary, fontFamily: 'Lexend_600SemiBold', fontSize: 15 }}>Choose Another Subject</Text>
        </TouchableOpacity>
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
            <Text style={styles.progressText}>Question {currentIdx + 1} of {questions.length}</Text>
            <View style={styles.timerBadge}>
              <Ionicons name="timer-outline" size={13} color={Colors.accentWarning} />
              <Text style={[styles.timerText, timeLeft < 60 && { color: Colors.accentError }]}>{formatTime(timeLeft)}</Text>
            </View>
          </View>
          <View style={styles.progressTrack}>
            <Animated.View style={[styles.progressFill, {
              width: progressAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
            }]} />
          </View>
        </View>
        <View style={styles.headerBtn} />
      </View>

      <ScrollView style={styles.scrollArea} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {current.difficulty && (
          <View style={styles.diffBadge}>
            <Text style={styles.diffText}>{current.difficulty.toUpperCase()}</Text>
          </View>
        )}
        <Text style={styles.questionText}>{current.questionText}</Text>

        {current.options.map((opt, oi) => {
          const isSelected = selected === oi;
          const isCorrect = answerResult?.correctOptionIndex === oi;
          const isWrong = isSelected && !answerResult?.isCorrect;

          let cardStyle: any[] = [styles.optionCard];
          if (answerResult) {
            if (isCorrect) cardStyle.push(styles.optionCorrect);
            else if (isWrong) cardStyle.push(styles.optionWrong);
          } else if (isSelected) {
            cardStyle.push(styles.optionCardSelected);
          }

          return (
            <TouchableOpacity
              key={oi}
              style={cardStyle}
              onPress={() => handleSelect(oi)}
              activeOpacity={answerResult ? 1 : 0.8}
              disabled={!!answerResult || submitting}
            >
              <View style={[
                styles.optionLabel,
                answerResult && isCorrect && { backgroundColor: Colors.accentSuccess, borderColor: Colors.accentSuccess },
                answerResult && isWrong && { backgroundColor: Colors.accentError, borderColor: Colors.accentError },
                !answerResult && isSelected && { backgroundColor: Colors.primary, borderColor: Colors.primary },
              ]}>
                <Text style={[
                  styles.optionLabelText,
                  ((answerResult && (isCorrect || isWrong)) || (!answerResult && isSelected)) && { color: Colors.onPrimary }
                ]}>
                  {String.fromCharCode(65 + oi)}
                </Text>
              </View>
              <Text style={[
                styles.optionText,
                answerResult && isCorrect && { color: Colors.accentSuccess, fontFamily: 'SourceSans3_600SemiBold' },
                answerResult && isWrong && { color: Colors.accentError },
                !answerResult && isSelected && { color: Colors.primary, fontFamily: 'SourceSans3_600SemiBold' },
              ]}>{opt.text}</Text>
              {submitting && isSelected && <ActivityIndicator size="small" color={Colors.primary} />}
            </TouchableOpacity>
          );
        })}

        {answerResult?.explanation && (
          <View style={styles.explanationCard}>
            <View style={styles.explanationHeader}>
              <Ionicons name="bulb-outline" size={16} color={Colors.primary} />
              <Text style={styles.explanationTitle}>Explanation</Text>
            </View>
            <Text style={styles.explanationBody}>{answerResult.explanation}</Text>
          </View>
        )}
      </ScrollView>

      {answerResult && (
        <View style={[styles.bottomNav, { paddingBottom: insets.bottom + (Platform.OS === 'web' ? 24 : 8) }]}>
          <View style={[
            styles.resultBadge,
            { backgroundColor: answerResult.isCorrect ? Colors.accentSuccess + '18' : Colors.accentError + '18' }
          ]}>
            <Ionicons
              name={answerResult.isCorrect ? 'checkmark-circle' : 'close-circle'}
              size={20}
              color={answerResult.isCorrect ? Colors.accentSuccess : Colors.accentError}
            />
            <Text style={[
              styles.resultBadgeText,
              { color: answerResult.isCorrect ? Colors.accentSuccess : Colors.accentError }
            ]}>
              {answerResult.isCorrect ? 'Correct!' : 'Incorrect'}
            </Text>
          </View>
          <TouchableOpacity style={styles.nextBtn} onPress={handleNext} activeOpacity={0.85}>
            <Text style={styles.nextBtnText}>
              {currentIdx === questions.length - 1 ? 'See Results' : 'Next Question'}
            </Text>
            <Ionicons name={currentIdx === questions.length - 1 ? 'checkmark' : 'arrow-forward'} size={18} color={Colors.onPrimary} />
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.surfaceBackground },
  quizHeader: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10,
    backgroundColor: Colors.surface, borderBottomWidth: 1, borderBottomColor: Colors.borderSubtle, gap: 8,
  },
  headerBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  progressSection: { flex: 1, gap: 6 },
  progressInfo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  progressText: { fontSize: 12, fontFamily: 'SourceSans3_400Regular', color: Colors.onSurfaceVariant },
  timerBadge: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  timerText: { fontSize: 12, fontFamily: 'SourceSans3_600SemiBold', color: Colors.accentWarning },
  progressTrack: { height: 4, backgroundColor: Colors.surfaceContainerHighest, borderRadius: Colors.radiusFull, overflow: 'hidden' },
  progressFill: { height: 4, backgroundColor: Colors.primary, borderRadius: Colors.radiusFull },
  scrollArea: { flex: 1 },
  scrollContent: { padding: 20, paddingBottom: 32 },
  diffBadge: {
    alignSelf: 'flex-start', backgroundColor: Colors.primary + '18', paddingHorizontal: 10, paddingVertical: 4,
    borderRadius: Colors.radiusFull, marginBottom: 12,
  },
  diffText: { fontSize: 10, fontFamily: 'SourceSans3_600SemiBold', color: Colors.primary, letterSpacing: 0.5 },
  questionText: { fontSize: 20, fontFamily: 'Lexend_700Bold', color: Colors.textPrimary, lineHeight: 30, marginBottom: 24 },
  optionCard: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    backgroundColor: Colors.surfaceCard, borderRadius: Colors.radiusLg,
    borderWidth: 1.5, borderColor: Colors.borderSubtle,
    padding: 16, marginBottom: 12,
  },
  optionCardSelected: { borderColor: Colors.primary, backgroundColor: Colors.primary + '0A' },
  optionCorrect: { borderColor: Colors.accentSuccess, backgroundColor: Colors.accentSuccess + '0F' },
  optionWrong: { borderColor: Colors.accentError, backgroundColor: Colors.accentError + '0F' },
  optionLabel: {
    width: 32, height: 32, borderRadius: 16,
    borderWidth: 1.5, borderColor: Colors.outline,
    alignItems: 'center', justifyContent: 'center', flexShrink: 0,
    backgroundColor: Colors.surfaceContainerLow,
  },
  optionLabelText: { fontSize: 13, fontFamily: 'Lexend_600SemiBold', color: Colors.onSurfaceVariant },
  optionText: { flex: 1, fontSize: 15, fontFamily: 'SourceSans3_400Regular', color: Colors.onSurface, lineHeight: 22 },
  explanationCard: {
    backgroundColor: Colors.primary + '0A', borderRadius: Colors.radiusMd,
    borderWidth: 1, borderColor: Colors.primary + '30', padding: 14, marginTop: 4,
  },
  explanationHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  explanationTitle: { fontSize: 14, fontFamily: 'Lexend_600SemiBold', color: Colors.primary },
  explanationBody: { fontSize: 14, fontFamily: 'SourceSans3_400Regular', color: Colors.textPrimary, lineHeight: 21 },
  bottomNav: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingHorizontal: 16, paddingTop: 12,
    backgroundColor: Colors.surface, borderTopWidth: 1, borderTopColor: Colors.borderSubtle,
  },
  resultBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 14, paddingVertical: 10, borderRadius: Colors.radiusMd,
  },
  resultBadgeText: { fontSize: 14, fontFamily: 'SourceSans3_600SemiBold' },
  nextBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    height: 48, borderRadius: Colors.radiusMd, backgroundColor: Colors.primary,
  },
  nextBtnText: { fontSize: 15, fontFamily: 'Lexend_600SemiBold', color: Colors.onPrimary },
  resultHero: { alignItems: 'center', paddingVertical: 28 },
  resultCircle: {
    width: 120, height: 120, borderRadius: 60, borderWidth: 4,
    alignItems: 'center', justifyContent: 'center', marginBottom: 20,
    backgroundColor: Colors.surfaceCard,
  },
  resultGrade: { fontSize: 28, fontFamily: 'Lexend_700Bold' },
  resultPct: { fontSize: 16, fontFamily: 'Lexend_600SemiBold' },
  resultTitle: { fontSize: 24, fontFamily: 'Lexend_700Bold', color: Colors.textPrimary, marginBottom: 4 },
  resultSub: { fontSize: 14, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  resultStats: {
    flexDirection: 'row', justifyContent: 'space-around', backgroundColor: Colors.surfaceCard,
    borderRadius: Colors.radiusLg, padding: 16, marginBottom: 24,
    borderWidth: 1, borderColor: Colors.borderSubtle,
  },
  resStat: { alignItems: 'center', gap: 4 },
  resStatNum: { fontSize: 20, fontFamily: 'Lexend_700Bold', color: Colors.textPrimary },
  resStatLbl: { fontSize: 12, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  reviewTitle: { fontSize: 18, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary, marginBottom: 14 },
  reviewCard: {
    backgroundColor: Colors.surfaceCard, borderRadius: Colors.radiusMd,
    padding: 14, marginBottom: 12, borderWidth: 1, borderColor: Colors.borderSubtle,
  },
  reviewQHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  reviewQNum: { fontSize: 12, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurfaceVariant },
  reviewQText: { fontSize: 14, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary, marginBottom: 10, lineHeight: 20 },
  reviewOption: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    padding: 10, borderRadius: Colors.radius, borderWidth: 1,
    borderColor: Colors.borderSubtle, marginBottom: 6,
  },
  reviewOptionText: { flex: 1, fontSize: 13, fontFamily: 'SourceSans3_400Regular', color: Colors.onSurface, lineHeight: 18 },
  explanationBox: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginTop: 10,
    padding: 10, backgroundColor: Colors.primary + '0A', borderRadius: Colors.radius,
  },
  explanationText: { flex: 1, fontSize: 12, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary, lineHeight: 18 },
  doneBtn: {
    backgroundColor: Colors.primary, borderRadius: Colors.radiusMd,
    height: 50, alignItems: 'center', justifyContent: 'center', marginTop: 8,
  },
  doneBtnText: { fontSize: 16, fontFamily: 'Lexend_600SemiBold', color: Colors.onPrimary },
});
