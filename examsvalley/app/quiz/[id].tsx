import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  Platform, Animated,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Colors } from '@/constants/colors';

const QUIZ_DATA: Record<string, { title: string; subject: string; questions: { id: string; text: string; context?: string; options: string[]; correct: number }[] }> = {
  default: {
    title: 'Software Engineering Principles',
    subject: 'Computer Science',
    questions: [
      {
        id: '1',
        text: 'Which of the following best describes the Single Responsibility Principle?',
        context: 'Consider the SOLID design principles in object-oriented programming context.',
        options: [
          'A class should have one, and only one, reason to change.',
          'Software entities should be open for extension, but closed for modification.',
          'Clients should not be forced to depend upon interfaces they do not use.',
          'High-level modules should not depend on low-level modules.',
        ],
        correct: 0,
      },
      {
        id: '2',
        text: 'What is the time complexity of binary search?',
        context: 'Assume the input array is sorted in ascending order.',
        options: ['O(n)', 'O(log n)', 'O(n²)', 'O(1)'],
        correct: 1,
      },
      {
        id: '3',
        text: 'Which HTTP method is idempotent but NOT safe?',
        context: 'REST API design principles apply here.',
        options: ['GET', 'POST', 'PUT', 'DELETE'],
        correct: 2,
      },
      {
        id: '4',
        text: 'In React, what hook is used to run side effects?',
        context: '',
        options: ['useState', 'useEffect', 'useContext', 'useMemo'],
        correct: 1,
      },
      {
        id: '5',
        text: 'What does SQL JOIN return by default (INNER JOIN)?',
        context: '',
        options: [
          'All rows from both tables',
          'Only matching rows from both tables',
          'All rows from the left table',
          'All rows from the right table',
        ],
        correct: 1,
      },
    ],
  },
};

export default function QuizScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const quiz = QUIZ_DATA[id as string] ?? QUIZ_DATA.default;
  const questions = quiz.questions;

  const [currentIdx, setCurrentIdx] = useState(0);
  const [selected, setSelected] = useState<Record<string, number>>({});
  const [showResult, setShowResult] = useState(false);
  const [flagged, setFlagged] = useState<Set<string>>(new Set());
  const [timeLeft, setTimeLeft] = useState(600);
  const progressAnim = useRef(new Animated.Value(0)).current;

  const current = questions[currentIdx];
  const progress = (currentIdx + 1) / questions.length;

  useEffect(() => {
    Animated.timing(progressAnim, {
      toValue: progress,
      duration: 300,
      useNativeDriver: false,
    }).start();
  }, [currentIdx]);

  useEffect(() => {
    if (showResult) return;
    const timer = setInterval(() => {
      setTimeLeft(t => {
        if (t <= 1) { clearInterval(timer); setShowResult(true); return 0; }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [showResult]);

  const formatTime = (s: number) => `${Math.floor(s / 60).toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`;

  function selectOption(idx: number) {
    Haptics.selectionAsync();
    setSelected(prev => ({ ...prev, [current.id]: idx }));
  }

  function toggleFlag() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setFlagged(prev => {
      const next = new Set(prev);
      if (next.has(current.id)) next.delete(current.id);
      else next.add(current.id);
      return next;
    });
  }

  function goNext() {
    if (currentIdx < questions.length - 1) {
      setCurrentIdx(i => i + 1);
    } else {
      setShowResult(true);
    }
  }

  function goPrev() {
    if (currentIdx > 0) setCurrentIdx(i => i - 1);
  }

  if (showResult) {
    const correct = questions.filter(q => selected[q.id] === q.correct).length;
    const score = Math.round((correct / questions.length) * 100);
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
          {/* Answer Review */}
          <Text style={styles.reviewTitle}>Answer Review</Text>
          {questions.map((q, qi) => (
            <View key={q.id} style={styles.reviewCard}>
              <View style={styles.reviewQHeader}>
                <Text style={styles.reviewQNum}>Q{qi + 1}</Text>
                {selected[q.id] === q.correct ? (
                  <Ionicons name="checkmark-circle" size={20} color={Colors.accentSuccess} />
                ) : (
                  <Ionicons name="close-circle" size={20} color={Colors.accentError} />
                )}
              </View>
              <Text style={styles.reviewQText}>{q.text}</Text>
              {q.options.map((opt, oi) => (
                <View key={oi} style={[
                  styles.reviewOption,
                  oi === q.correct && { backgroundColor: Colors.accentSuccess + '18', borderColor: Colors.accentSuccess },
                  selected[q.id] === oi && oi !== q.correct && { backgroundColor: Colors.accentError + '18', borderColor: Colors.accentError },
                ]}>
                  <Text style={[
                    styles.reviewOptionText,
                    oi === q.correct && { color: Colors.accentSuccess },
                    selected[q.id] === oi && oi !== q.correct && { color: Colors.accentError },
                  ]}>{opt}</Text>
                  {oi === q.correct && <Ionicons name="checkmark" size={14} color={Colors.accentSuccess} />}
                </View>
              ))}
            </View>
          ))}
          <TouchableOpacity style={styles.doneBtn} onPress={() => router.back()}>
            <Text style={styles.doneBtnText}>Done</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 0) }]}>
      {/* Header */}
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

      {/* Question */}
      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {current.context ? (
          <Text style={styles.questionContext}>{current.context}</Text>
        ) : null}
        <Text style={styles.questionText}>{current.text}</Text>

        {current.options.map((option, oi) => {
          const isSelected = selected[current.id] === oi;
          return (
            <TouchableOpacity
              key={oi}
              style={[styles.optionCard, isSelected && styles.optionCardSelected]}
              onPress={() => selectOption(oi)}
              activeOpacity={0.8}
            >
              <View style={[styles.optionRadio, isSelected && styles.optionRadioSelected]}>
                {isSelected && <Ionicons name="checkmark" size={14} color={Colors.onPrimary} />}
              </View>
              <Text style={[styles.optionText, isSelected && styles.optionTextSelected]}>{option}</Text>
              {isSelected && <View style={styles.optionHighlight} />}
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Bottom Nav */}
      <View style={[styles.bottomNav, { paddingBottom: insets.bottom + (Platform.OS === 'web' ? 34 : 8) }]}>
        <TouchableOpacity
          style={[styles.navBtn, styles.navBtnSecondary, currentIdx === 0 && { opacity: 0.4 }]}
          onPress={goPrev}
          disabled={currentIdx === 0}
        >
          <Ionicons name="arrow-back" size={18} color={Colors.textSecondary} />
          <Text style={styles.navBtnTextSecondary}>Previous</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.navBtn}
          onPress={goNext}
          activeOpacity={0.85}
        >
          <Text style={styles.navBtnText}>
            {currentIdx === questions.length - 1 ? 'Finish' : 'Next'}
          </Text>
          <Ionicons name={currentIdx === questions.length - 1 ? 'checkmark' : 'arrow-forward'} size={18} color={Colors.onPrimary} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.surfaceBackground },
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
  questionContext: {
    fontSize: 14,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.textSecondary,
    marginBottom: 12,
    fontStyle: 'italic',
    lineHeight: 20,
  },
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
    gap: 14,
    backgroundColor: Colors.surfaceCard,
    borderRadius: Colors.radiusLg,
    borderWidth: 1.5,
    borderColor: Colors.borderSubtle,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
    overflow: 'hidden',
  },
  optionCardSelected: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryFixed + '40',
  },
  optionHighlight: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
    backgroundColor: Colors.primary,
    borderRadius: 2,
  },
  optionRadio: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: Colors.outline,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  optionRadioSelected: { backgroundColor: Colors.primary, borderColor: Colors.primary },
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
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3,
  },
  navBtnSecondary: {
    backgroundColor: Colors.surfaceContainerLow,
    shadowColor: 'transparent',
    elevation: 0,
  },
  navBtnText: { fontSize: 15, fontFamily: 'Lexend_600SemiBold', color: Colors.onPrimary },
  navBtnTextSecondary: { fontSize: 15, fontFamily: 'Lexend_600SemiBold', color: Colors.textSecondary },
  // Result page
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
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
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
