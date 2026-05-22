import React, { useEffect, useMemo, useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  Platform, ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { Colors } from '@/constants/colors';
import { api, CurriculumSubject, curriculumApi, studentRegistrationApi } from '@/lib/api';
import { resolveRegisteredSubject } from '@/lib/student-personalization';

const MODES = [
  { key: 'practice', label: 'Practice', icon: 'school-outline', desc: 'Learn at your own pace' },
  { key: 'timed', label: 'Timed', icon: 'timer-outline', desc: 'Race against the clock' },
  { key: 'exam', label: 'Exam', icon: 'document-text-outline', desc: 'Simulate real exam conditions' },
];

const DIFFICULTIES = [
  { key: undefined, label: 'Any' },
  { key: 'easy', label: 'Easy' },
  { key: 'medium', label: 'Medium' },
  { key: 'hard', label: 'Hard' },
];

const COUNTS = [5, 10, 15, 20, 30];

export default function McqSetupScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ subjectId?: string }>();
  const [selectedSubject, setSelectedSubject] = useState<string | null>(null);
  const [mode, setMode] = useState('practice');
  const [difficulty, setDifficulty] = useState<string | undefined>(undefined);
  const [count, setCount] = useState(10);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');

  const { data: registration } = useQuery({
    queryKey: ['student-registration'],
    queryFn: studentRegistrationApi.get,
    staleTime: 60 * 1000,
  });

  const { data: subjects = [], isLoading } = useQuery<CurriculumSubject[]>({
    queryKey: ['curriculum-subjects-all'],
    queryFn: curriculumApi.getAllSubjects,
    staleTime: 10 * 60 * 1000,
  });

  const registeredSubject = resolveRegisteredSubject(registration, subjects);
  const orderedSubjects = useMemo(() => {
    if (!registeredSubject) return subjects;
    return [registeredSubject, ...subjects.filter(subject => subject.id !== registeredSubject.id)];
  }, [registeredSubject, subjects]);

  useEffect(() => {
    if (selectedSubject) return;
    if (params.subjectId) {
      setSelectedSubject(params.subjectId);
    } else if (registeredSubject) {
      setSelectedSubject(registeredSubject.id);
    }
  }, [params.subjectId, registeredSubject, selectedSubject]);

  async function handleStart() {
    if (!selectedSubject) {
      setError('Please select a subject to continue.');
      return;
    }
    setError('');
    setStarting(true);
    try {
      const body: any = {
        subjectId: selectedSubject,
        mode,
        questionCount: count,
      };
      if (difficulty) body.difficulty = difficulty;

      const result = await api.post<any>('/api/mcq/sessions/start', body);
      router.push({
        pathname: '/quiz/mcq-session',
        params: {
          sessionId: result.session.id,
          questions: JSON.stringify(result.questions),
          subjectId: selectedSubject,
        },
      });
    } catch (e: any) {
      const msg: string = e?.message || '';
      if (
        msg.toLowerCase().includes('no questions') ||
        msg.includes('404') ||
        msg.toLowerCase().includes('not found')
      ) {
        setError('No questions available for this subject yet. Try a different subject.');
      } else {
        setError(msg || 'Could not start session. Try a different subject or fewer questions.');
      }
    } finally {
      setStarting(false);
    }
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 0) }]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.canGoBack() ? router.back() : router.replace('/(tabs)')}>
          <Ionicons name="arrow-back" size={22} color={Colors.onSurfaceVariant} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Question Bank MCQs</Text>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 120 }}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Choose a Subject</Text>
          {isLoading ? (
            <ActivityIndicator color={Colors.primary} style={{ marginVertical: 16 }} />
          ) : (
            <View style={styles.subjectGrid}>
              {orderedSubjects.map(s => {
                const isSelected = selectedSubject === s.id;
                return (
                  <TouchableOpacity
                    key={s.id}
                    style={[styles.subjectCard, isSelected && styles.subjectCardSelected]}
                    onPress={() => setSelectedSubject(isSelected ? null : s.id)}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name="book-outline"
                      size={18}
                      color={isSelected ? Colors.onPrimary : Colors.primary}
                    />
                    <Text style={[styles.subjectCardText, isSelected && styles.subjectCardTextSelected]} numberOfLines={2}>
                      {s.subjectName}
                    </Text>
                    {isSelected && <View style={styles.selectedDot} />}
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Practice Style</Text>
          <View style={styles.modeRow}>
            {MODES.map(m => (
              <TouchableOpacity
                key={m.key}
                style={[styles.modeCard, mode === m.key && styles.modeCardActive]}
                onPress={() => setMode(m.key)}
                activeOpacity={0.8}
              >
                <Ionicons name={m.icon as any} size={22} color={mode === m.key ? Colors.onPrimary : Colors.primary} />
                <Text style={[styles.modeLabel, mode === m.key && styles.modeLabelActive]}>{m.label}</Text>
                <Text style={[styles.modeDesc, mode === m.key && { color: 'rgba(255,255,255,0.75)' }]}>{m.desc}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Difficulty</Text>
          <View style={styles.chipRow}>
            {DIFFICULTIES.map(d => (
              <TouchableOpacity
                key={d.label}
                style={[styles.chip, difficulty === d.key && styles.chipActive]}
                onPress={() => setDifficulty(d.key)}
              >
                <Text style={[styles.chipText, difficulty === d.key && styles.chipTextActive]}>{d.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Number of Questions</Text>
          <View style={styles.chipRow}>
            {COUNTS.map(c => (
              <TouchableOpacity
                key={c}
                style={[styles.chip, count === c && styles.chipActive]}
                onPress={() => setCount(c)}
              >
                <Text style={[styles.chipText, count === c && styles.chipTextActive]}>{c}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {error ? (
          <View style={styles.errorBox}>
            <Ionicons name="alert-circle-outline" size={18} color={Colors.accentError} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}
      </ScrollView>

      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + (Platform.OS === 'web' ? 24 : 8) }]}>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryText}>{count} questions</Text>
          <Text style={styles.summaryDot}>·</Text>
          <Text style={styles.summaryText}>{mode}</Text>
          {difficulty && <><Text style={styles.summaryDot}>·</Text><Text style={styles.summaryText}>{difficulty}</Text></>}
        </View>
        <TouchableOpacity
          style={[styles.startBtn, (!selectedSubject || starting) && styles.startBtnDisabled]}
          onPress={handleStart}
          disabled={!selectedSubject || starting}
          activeOpacity={0.85}
        >
          {starting ? (
            <ActivityIndicator color={Colors.onPrimary} />
          ) : (
            <>
              <Text style={styles.startBtnText}>Start Question Bank</Text>
              <Ionicons name="arrow-forward" size={18} color={Colors.onPrimary} />
            </>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.surfaceBackground },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 12, paddingVertical: 12,
    backgroundColor: Colors.surface, borderBottomWidth: 1, borderBottomColor: Colors.borderSubtle,
  },
  backBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary },
  section: { paddingHorizontal: 16, paddingTop: 24 },
  sectionTitle: { fontSize: 16, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary, marginBottom: 12 },
  subjectGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  subjectCard: {
    flexBasis: '47%', flexGrow: 1, backgroundColor: Colors.surfaceCard,
    borderRadius: Colors.radiusMd, padding: 14, borderWidth: 1.5, borderColor: Colors.borderSubtle,
    gap: 6, position: 'relative',
  },
  subjectCardSelected: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  subjectCardText: { fontSize: 13, fontFamily: 'SourceSans3_600SemiBold', color: Colors.textPrimary, lineHeight: 18 },
  subjectCardTextSelected: { color: Colors.onPrimary },
  selectedDot: {
    position: 'absolute', top: 8, right: 8,
    width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.onPrimary,
  },
  modeRow: { flexDirection: 'row', gap: 10 },
  modeCard: {
    flex: 1, backgroundColor: Colors.surfaceCard, borderRadius: Colors.radiusMd,
    padding: 14, borderWidth: 1.5, borderColor: Colors.borderSubtle, alignItems: 'center', gap: 4,
  },
  modeCardActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  modeLabel: { fontSize: 13, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary },
  modeLabelActive: { color: Colors.onPrimary },
  modeDesc: { fontSize: 10, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary, textAlign: 'center' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 16, paddingVertical: 8, backgroundColor: Colors.surfaceCard,
    borderRadius: Colors.radiusFull, borderWidth: 1.5, borderColor: Colors.borderSubtle,
  },
  chipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { fontSize: 13, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurface },
  chipTextActive: { color: Colors.onPrimary },
  errorBox: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    marginHorizontal: 16, marginTop: 16, padding: 12,
    backgroundColor: Colors.accentError + '12', borderRadius: Colors.radiusMd,
  },
  errorText: { flex: 1, fontSize: 13, fontFamily: 'SourceSans3_400Regular', color: Colors.accentError },
  bottomBar: {
    paddingHorizontal: 16, paddingTop: 12,
    backgroundColor: Colors.surface, borderTopWidth: 1, borderTopColor: Colors.borderSubtle,
  },
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 },
  summaryText: { fontSize: 13, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  summaryDot: { fontSize: 13, color: Colors.outlineVariant },
  startBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    height: 50, borderRadius: Colors.radiusMd, backgroundColor: Colors.primary,
    shadowColor: Colors.primary, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.25, shadowRadius: 8, elevation: 4,
  },
  startBtnDisabled: { opacity: 0.5 },
  startBtnText: { fontSize: 16, fontFamily: 'Lexend_600SemiBold', color: Colors.onPrimary },
});
