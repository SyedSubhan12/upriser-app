import React from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, Platform, ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/context/AuthContext';
import { Colors } from '@/constants/colors';
import { api, Subject, Quiz } from '@/lib/api';

const SUBJECT_ICON_MAP: Record<string, { icon: string; color: string; bg: string }> = {
  math: { icon: 'calculator-outline', color: Colors.tertiary, bg: Colors.tertiary + '18' },
  biology: { icon: 'leaf-outline', color: Colors.secondary, bg: Colors.secondary + '18' },
  chemistry: { icon: 'flask-outline', color: Colors.accentError, bg: Colors.accentError + '18' },
  physics: { icon: 'planet-outline', color: Colors.tertiary, bg: Colors.tertiary + '18' },
  english: { icon: 'language-outline', color: Colors.accentWarning, bg: Colors.accentWarning + '18' },
  history: { icon: 'earth-outline', color: Colors.primary, bg: Colors.primary + '18' },
  computer: { icon: 'code-slash-outline', color: Colors.tertiary, bg: Colors.tertiary + '18' },
  default: { icon: 'book-outline', color: Colors.primary, bg: Colors.primary + '18' },
};

function getSubjectMeta(name: string) {
  const lower = (name || '').toLowerCase();
  for (const [key, val] of Object.entries(SUBJECT_ICON_MAP)) {
    if (lower.includes(key)) return val;
  }
  return SUBJECT_ICON_MAP.default;
}

interface McqSessionStats {
  totalSessions: number;
  avgScore: number;
  totalCorrect: number;
  totalQuestions: number;
}

export default function StudentHome() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const firstName = user?.name?.split(' ')[0] ?? 'Student';

  const { data: subjects = [], isLoading: subjectsLoading } = useQuery<Subject[]>({
    queryKey: ['subjects'],
    queryFn: () => api.get<Subject[]>('/api/subjects'),
    staleTime: 5 * 60 * 1000,
  });

  const { data: quizzes = [] } = useQuery<Quiz[]>({
    queryKey: ['quizzes'],
    queryFn: () => api.get<Quiz[]>('/api/quizzes'),
    staleTime: 5 * 60 * 1000,
  });

  const { data: stats } = useQuery<McqSessionStats>({
    queryKey: ['mcq-stats', user?.id],
    queryFn: async () => {
      try {
        const sessions = await api.get<any[]>('/api/mcq/sessions');
        const completed = sessions.filter((s: any) => s.completedAt);
        const totalQ = completed.reduce((a: number, s: any) => a + (s.totalQuestions || 0), 0);
        const totalC = completed.reduce((a: number, s: any) => a + (s.correctCount || 0), 0);
        return {
          totalSessions: completed.length,
          avgScore: totalQ > 0 ? Math.round((totalC / totalQ) * 100) : 0,
          totalCorrect: totalC,
          totalQuestions: totalQ,
        };
      } catch { return { totalSessions: 0, avgScore: 0, totalCorrect: 0, totalQuestions: 0 }; }
    },
    enabled: !!user,
    staleTime: 5 * 60 * 1000,
  });

  const displayedSubjects = subjects.slice(0, 4);
  const latestQuiz = quizzes[0];

  return (
    <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 0) }]}>
      <View style={styles.header}>
        <View style={{ width: 44 }} />
        <Text style={styles.headerTitle}>ExamsValley</Text>
        <TouchableOpacity style={styles.notifBtn} onPress={() => router.push('/announcements')}>
          <Ionicons name="notifications-outline" size={22} color={Colors.primary} />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: Platform.OS === 'web' ? 34 : 100 }}>
        <View style={styles.welcomeSection}>
          <Text style={styles.welcomeTitle}>Welcome back, {firstName}!</Text>
          <Text style={styles.welcomeSubtitle}>Ready to ace your exams today?</Text>
        </View>

        <TouchableOpacity
          style={styles.dailyQuizCard}
          onPress={() => router.push('/quiz/mcq')}
          activeOpacity={0.9}
        >
          <View style={styles.dailyQuizContent}>
            <View style={styles.dailyQuizBadge}>
              <Ionicons name="flash" size={12} color={Colors.primary} />
              <Text style={styles.dailyQuizBadgeText}>MCQ PRACTICE</Text>
            </View>
            <Text style={styles.dailyQuizTitle}>Practice with Real Questions</Text>
            <Text style={styles.dailyQuizDesc}>Choose a subject and test your knowledge.</Text>
            <View style={styles.dailyQuizBtn}>
              <Text style={styles.dailyQuizBtnText}>Start Now</Text>
              <Ionicons name="arrow-forward" size={14} color={Colors.primary} />
            </View>
          </View>
          <View style={styles.dailyQuizIconWrap}>
            <Ionicons name="help-circle" size={64} color='rgba(255,255,255,0.25)' />
          </View>
        </TouchableOpacity>

        <View style={styles.statsSection}>
          <View style={[styles.statCard, { backgroundColor: Colors.primary + '0D' }]}>
            <Text style={[styles.statValue, { color: Colors.primary }]}>{stats?.totalSessions ?? '—'}</Text>
            <Text style={styles.statLabel}>Sessions</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: Colors.secondary + '0D' }]}>
            <Text style={[styles.statValue, { color: Colors.secondary }]}>{stats?.avgScore != null ? `${stats.avgScore}%` : '—'}</Text>
            <Text style={styles.statLabel}>Avg Score</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: Colors.tertiary + '0D' }]}>
            <Text style={[styles.statValue, { color: Colors.tertiary }]}>{stats?.totalCorrect ?? '—'}</Text>
            <Text style={styles.statLabel}>Correct</Text>
          </View>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Subjects</Text>
          <TouchableOpacity onPress={() => router.push('/(tabs)/practice')}>
            <Text style={styles.seeAll}>SEE ALL</Text>
          </TouchableOpacity>
        </View>

        {subjectsLoading ? (
          <ActivityIndicator color={Colors.primary} style={{ marginVertical: 12 }} />
        ) : (
          <View style={styles.categoriesGrid}>
            {displayedSubjects.map((s, i) => {
              const meta = getSubjectMeta(s.subjectName || s.name);
              return (
                <TouchableOpacity
                  key={s.id}
                  style={[styles.categoryCard, { backgroundColor: Colors.surfaceCard }]}
                  activeOpacity={0.8}
                  onPress={() => router.push('/(tabs)/practice')}
                >
                  <View style={[styles.categoryIconWrap, { backgroundColor: meta.bg }]}>
                    <Ionicons name={meta.icon as any} size={24} color={meta.color} />
                  </View>
                  <Text style={styles.categoryName} numberOfLines={2}>{s.subjectName || s.name}</Text>
                </TouchableOpacity>
              );
            })}
            {displayedSubjects.length === 0 && (
              <>
                {[
                  { name: 'Mathematics', meta: getSubjectMeta('math') },
                  { name: 'Science', meta: getSubjectMeta('biology') },
                  { name: 'English', meta: getSubjectMeta('english') },
                  { name: 'History', meta: getSubjectMeta('history') },
                ].map((c, i) => (
                  <TouchableOpacity key={i} style={[styles.categoryCard, { backgroundColor: Colors.surfaceCard }]} activeOpacity={0.8}>
                    <View style={[styles.categoryIconWrap, { backgroundColor: c.meta.bg }]}>
                      <Ionicons name={c.meta.icon as any} size={24} color={c.meta.color} />
                    </View>
                    <Text style={styles.categoryName}>{c.name}</Text>
                  </TouchableOpacity>
                ))}
              </>
            )}
          </View>
        )}

        {latestQuiz && (
          <>
            <View style={[styles.sectionHeader, { marginTop: 4 }]}>
              <Text style={styles.sectionTitle}>Recent Quizzes</Text>
              <TouchableOpacity onPress={() => router.push('/(tabs)/practice')}>
                <Text style={styles.seeAll}>SEE ALL</Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity
              style={styles.quizCard}
              onPress={() => router.push(`/quiz/${latestQuiz.id}`)}
              activeOpacity={0.85}
            >
              <View style={[styles.quizIconWrap, { backgroundColor: Colors.primary + '18' }]}>
                <Ionicons name="book-outline" size={20} color={Colors.primary} />
              </View>
              <View style={styles.quizInfo}>
                <Text style={styles.quizTitle}>{latestQuiz.title}</Text>
                {latestQuiz.description && (
                  <Text style={styles.quizDesc} numberOfLines={1}>{latestQuiz.description}</Text>
                )}
                <View style={styles.quizMeta}>
                  {latestQuiz.duration && (
                    <View style={styles.quizMetaItem}>
                      <Ionicons name="time-outline" size={12} color={Colors.textSecondary} />
                      <Text style={styles.quizMetaText}>{latestQuiz.duration} min</Text>
                    </View>
                  )}
                  <View style={[styles.publishBadge, { backgroundColor: latestQuiz.isActive ? Colors.accentSuccess + '18' : Colors.outlineVariant + '18' }]}>
                    <Text style={[styles.publishText, { color: latestQuiz.isActive ? Colors.accentSuccess : Colors.outlineVariant }]}>
                      {latestQuiz.isActive ? 'Active' : 'Inactive'}
                    </Text>
                  </View>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={18} color={Colors.outlineVariant} />
            </TouchableOpacity>
          </>
        )}

        <View style={[styles.sectionHeader, { marginTop: 12 }]}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
        </View>
        <View style={styles.quickActions}>
          <TouchableOpacity style={styles.quickAction} onPress={() => router.push('/quiz/mcq')} activeOpacity={0.8}>
            <View style={[styles.quickActionIcon, { backgroundColor: Colors.primary + '18' }]}>
              <Ionicons name="flash-outline" size={22} color={Colors.primary} />
            </View>
            <Text style={styles.quickActionLabel}>MCQ Practice</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.quickAction} onPress={() => router.push('/(tabs)/practice')} activeOpacity={0.8}>
            <View style={[styles.quickActionIcon, { backgroundColor: Colors.secondary + '18' }]}>
              <Ionicons name="library-outline" size={22} color={Colors.secondary} />
            </View>
            <Text style={styles.quickActionLabel}>All Quizzes</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.quickAction} onPress={() => router.push('/(tabs)/results')} activeOpacity={0.8}>
            <View style={[styles.quickActionIcon, { backgroundColor: Colors.tertiary + '18' }]}>
              <Ionicons name="bar-chart-outline" size={22} color={Colors.tertiary} />
            </View>
            <Text style={styles.quickActionLabel}>My Results</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.quickAction} onPress={() => router.push('/announcements')} activeOpacity={0.8}>
            <View style={[styles.quickActionIcon, { backgroundColor: Colors.accentWarning + '18' }]}>
              <Ionicons name="megaphone-outline" size={22} color={Colors.accentWarning} />
            </View>
            <Text style={styles.quickActionLabel}>Updates</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.surfaceBackground },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, height: 56, backgroundColor: Colors.surface,
    borderBottomWidth: 1, borderBottomColor: Colors.borderSubtle,
  },
  headerTitle: { fontSize: 20, fontFamily: 'Lexend_700Bold', color: Colors.primary },
  notifBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  welcomeSection: { paddingHorizontal: 16, paddingTop: 20, paddingBottom: 16 },
  welcomeTitle: { fontSize: 26, fontFamily: 'Lexend_700Bold', color: Colors.textPrimary, marginBottom: 4 },
  welcomeSubtitle: { fontSize: 15, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  dailyQuizCard: {
    marginHorizontal: 16, marginBottom: 20, borderRadius: Colors.radiusLg,
    backgroundColor: Colors.primary, padding: 20, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'space-between', overflow: 'hidden',
    shadowColor: Colors.primary, shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35, shadowRadius: 12, elevation: 6,
  },
  dailyQuizContent: { flex: 1 },
  dailyQuizBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: 'rgba(255,255,255,0.2)', alignSelf: 'flex-start',
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: Colors.radiusFull, marginBottom: 10,
  },
  dailyQuizBadgeText: { fontSize: 10, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onPrimary, letterSpacing: 1 },
  dailyQuizTitle: { fontSize: 18, fontFamily: 'Lexend_700Bold', color: Colors.onPrimary, marginBottom: 4 },
  dailyQuizDesc: { fontSize: 13, fontFamily: 'SourceSans3_400Regular', color: 'rgba(255,255,255,0.85)', marginBottom: 14 },
  dailyQuizBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: Colors.onPrimary,
    alignSelf: 'flex-start', paddingHorizontal: 16, paddingVertical: 8, borderRadius: Colors.radiusFull,
  },
  dailyQuizBtnText: { fontSize: 13, fontFamily: 'SourceSans3_600SemiBold', color: Colors.primary },
  dailyQuizIconWrap: { position: 'absolute', right: -8, top: -8, opacity: 0.3 },
  statsSection: { flexDirection: 'row', paddingHorizontal: 16, gap: 10, marginBottom: 24 },
  statCard: { flex: 1, borderRadius: Colors.radiusMd, padding: 14, alignItems: 'center', gap: 4 },
  statValue: { fontSize: 22, fontFamily: 'Lexend_700Bold' },
  statLabel: { fontSize: 11, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  sectionHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 16, marginBottom: 12,
  },
  sectionTitle: { fontSize: 17, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary },
  seeAll: { fontSize: 11, fontFamily: 'SourceSans3_600SemiBold', color: Colors.primary, letterSpacing: 0.5 },
  categoriesGrid: {
    flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 12, gap: 8, marginBottom: 20,
  },
  categoryCard: {
    flex: 1, minWidth: '45%', borderRadius: Colors.radiusMd, padding: 16, alignItems: 'center',
    borderWidth: 1, borderColor: Colors.borderSubtle,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.04, shadowRadius: 4, elevation: 1,
    gap: 10,
  },
  categoryIconWrap: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  categoryName: { fontSize: 13, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary, textAlign: 'center' },
  quizCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    marginHorizontal: 16, marginBottom: 12, backgroundColor: Colors.surfaceCard,
    borderRadius: Colors.radiusMd, padding: 14,
    borderWidth: 1, borderColor: Colors.borderSubtle,
  },
  quizIconWrap: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  quizInfo: { flex: 1 },
  quizTitle: { fontSize: 15, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary, marginBottom: 2 },
  quizDesc: { fontSize: 12, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary, marginBottom: 6 },
  quizMeta: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  quizMetaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  quizMetaText: { fontSize: 11, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  publishBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: Colors.radiusFull },
  publishText: { fontSize: 10, fontFamily: 'SourceSans3_600SemiBold' },
  quickActions: {
    flexDirection: 'row', paddingHorizontal: 12, gap: 8, marginBottom: 12,
  },
  quickAction: { flex: 1, alignItems: 'center', gap: 8 },
  quickActionIcon: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  quickActionLabel: { fontSize: 11, fontFamily: 'SourceSans3_600SemiBold', color: Colors.textSecondary, textAlign: 'center' },
});
