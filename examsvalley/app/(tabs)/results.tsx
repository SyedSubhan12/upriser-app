import React, { useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, Platform, ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { Colors } from '@/constants/colors';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

interface McqSession {
  id: string;
  subjectId?: string;
  mode?: string;
  totalQuestions: number;
  correctCount: number;
  answeredCount?: number;
  settings?: Record<string, any>;
  completedAt?: string;
  createdAt?: string;
}

function gradeFromScore(score: number) {
  if (score >= 90) return { grade: 'A', color: Colors.accentSuccess };
  if (score >= 80) return { grade: 'B+', color: Colors.secondary };
  if (score >= 70) return { grade: 'B', color: Colors.secondary };
  if (score >= 60) return { grade: 'C', color: Colors.accentWarning };
  return { grade: 'F', color: Colors.accentError };
}

function formatDate(d?: string) {
  if (!d) return '';
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function getSessionTitle(session: McqSession) {
  if (session.settings?.source === 'past-paper-viewer') {
    const year = session.settings?.year;
    const paper = session.settings?.paper;
    const variant = session.settings?.variant;
    return `Past Paper${year ? ` ${year}` : ''}${paper ? ` · P${paper}` : ''}${variant ? ` V${variant}` : ''}`;
  }
  return `${session.totalQuestions} questions · ${session.correctCount} correct`;
}

function getSessionLabel(session: McqSession) {
  if (session.settings?.source === 'past-paper-viewer') {
    return 'PAST PAPER MCQ';
  }
  return `${session.mode?.toUpperCase() || 'MCQ'} PRACTICE`;
}

export default function ResultsScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const { data: sessions = [], isLoading } = useQuery<McqSession[]>({
    queryKey: ['mcq-sessions', user?.id],
    queryFn: () => api.get<McqSession[]>('/api/mcq/sessions'),
    enabled: !!user,
    staleTime: 2 * 60 * 1000,
  });

  const completed = sessions.filter(s => s.completedAt);
  const totalQ = completed.reduce((a, s) => a + (s.totalQuestions || 0), 0);
  const totalC = completed.reduce((a, s) => a + (s.correctCount || 0), 0);
  const avgScore = totalQ > 0 ? Math.round((totalC / totalQ) * 100) : 0;
  const bestScore = completed.length > 0
    ? Math.max(...completed.map(s => s.totalQuestions > 0 ? Math.round((s.correctCount / s.totalQuestions) * 100) : 0))
    : 0;

  const STATS = [
    { label: 'Sessions Done', value: completed.length.toString(), icon: 'checkmark-circle-outline', color: Colors.primary },
    { label: 'Avg. Score', value: `${avgScore}%`, icon: 'trending-up-outline', color: Colors.secondary },
    { label: 'Best Score', value: `${bestScore}%`, icon: 'trophy-outline', color: Colors.accentWarning },
    { label: 'Total Questions', value: totalQ.toString(), icon: 'list-outline', color: Colors.tertiary },
  ];

  const chartData = completed.slice(-5).reverse();

  return (
    <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 0) }]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>My Results</Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>
        <View style={styles.statsGrid}>
          {STATS.map((stat, i) => (
            <View key={i} style={styles.statCard}>
              <View style={[styles.statIconWrap, { backgroundColor: stat.color + '18' }]}>
                <Ionicons name={stat.icon as any} size={20} color={stat.color} />
              </View>
              <Text style={styles.statValue}>{stat.value}</Text>
              <Text style={styles.statLabel}>{stat.label}</Text>
            </View>
          ))}
        </View>

        {chartData.length > 0 && (
          <View style={styles.chartSection}>
            <Text style={styles.sectionTitle}>Recent Performance</Text>
            <View style={styles.barChart}>
              {chartData.map((s) => {
                const score = s.totalQuestions > 0 ? Math.round((s.correctCount / s.totalQuestions) * 100) : 0;
                const barColor = score >= 90 ? Colors.accentSuccess : score >= 75 ? Colors.secondary : score >= 60 ? Colors.accentWarning : Colors.accentError;
                return (
                  <View key={s.id} style={styles.barColumn}>
                    <Text style={styles.barScore}>{score}%</Text>
                    <View style={styles.barTrack}>
                      <View style={[styles.barFill, { height: `${Math.max(score, 4)}%`, backgroundColor: barColor }]} />
                    </View>
                    <Text style={styles.barLabel} numberOfLines={1}>{s.mode || 'MCQ'}</Text>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Session History</Text>
        </View>

        {isLoading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator color={Colors.primary} size="large" />
            <Text style={styles.loadingText}>Loading your results...</Text>
          </View>
        ) : completed.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="bar-chart-outline" size={44} color={Colors.outlineVariant} />
            <Text style={styles.emptyTitle}>No sessions yet</Text>
            <Text style={styles.emptyText}>Complete a practice session to see your results here.</Text>
          </View>
        ) : (
          <View style={styles.resultsList}>
            {completed.map(session => {
              const score = session.totalQuestions > 0
                ? Math.round((session.correctCount / session.totalQuestions) * 100)
                : 0;
              const { grade, color: gradeColor } = gradeFromScore(score);
              const isExpanded = expandedId === session.id;

              return (
                <TouchableOpacity
                  key={session.id}
                  style={styles.resultCard}
                  onPress={() => setExpandedId(isExpanded ? null : session.id)}
                  activeOpacity={0.85}
                >
                  <View style={styles.resultCardTop}>
                    <View style={[styles.gradeCircle, { borderColor: gradeColor }]}>
                      <Text style={[styles.gradeText, { color: gradeColor }]}>{grade}</Text>
                    </View>
                    <View style={styles.resultInfo}>
                      <Text style={styles.resultSubject}>{getSessionLabel(session)}</Text>
                      <Text style={styles.resultTitle} numberOfLines={1}>{getSessionTitle(session)}</Text>
                      <View style={styles.resultMeta}>
                        <Ionicons name="calendar-outline" size={11} color={Colors.textSecondary} />
                        <Text style={styles.resultMetaText}>{formatDate(session.completedAt)}</Text>
                      </View>
                    </View>
                    <View style={styles.resultScore}>
                      <Text style={[styles.resultScoreNum, { color: gradeColor }]}>{score}%</Text>
                      <Ionicons name={isExpanded ? 'chevron-up' : 'chevron-down'} size={14} color={Colors.outlineVariant} />
                    </View>
                  </View>

                  <View style={styles.scoreTrack}>
                    <View style={[styles.scoreFill, { width: `${score}%`, backgroundColor: gradeColor }]} />
                  </View>

                  {isExpanded && (
                    <View style={styles.expandedDetails}>
                      <View style={styles.detailRow}>
                        <View style={styles.detailItem}>
                          <Text style={styles.detailLabel}>Correct</Text>
                          <Text style={[styles.detailValue, { color: Colors.accentSuccess }]}>{session.correctCount}/{session.totalQuestions}</Text>
                        </View>
                        <View style={styles.detailItem}>
                          <Text style={styles.detailLabel}>Incorrect</Text>
                          <Text style={[styles.detailValue, { color: Colors.accentError }]}>{session.totalQuestions - session.correctCount}/{session.totalQuestions}</Text>
                        </View>
                        <View style={styles.detailItem}>
                          <Text style={styles.detailLabel}>Score</Text>
                          <Text style={[styles.detailValue, { color: gradeColor }]}>{score}%</Text>
                        </View>
                      </View>
                    </View>
                  )}
                </TouchableOpacity>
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
    paddingHorizontal: 16, paddingVertical: 14,
    backgroundColor: Colors.surface, borderBottomWidth: 1, borderBottomColor: Colors.borderSubtle,
  },
  headerTitle: { fontSize: 22, fontFamily: 'Lexend_700Bold', color: Colors.textPrimary },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', padding: 16, gap: 10 },
  statCard: {
    flex: 1, minWidth: '45%', backgroundColor: Colors.surfaceCard, borderRadius: Colors.radiusMd,
    padding: 14, alignItems: 'flex-start', gap: 8, borderWidth: 1, borderColor: Colors.borderSubtle,
  },
  statIconWrap: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  statValue: { fontSize: 22, fontFamily: 'Lexend_700Bold', color: Colors.textPrimary },
  statLabel: { fontSize: 12, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  chartSection: {
    marginHorizontal: 16, marginBottom: 16, backgroundColor: Colors.surfaceCard,
    borderRadius: Colors.radiusLg, padding: 16, borderWidth: 1, borderColor: Colors.borderSubtle,
  },
  sectionTitle: { fontSize: 17, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary, marginBottom: 16 },
  barChart: { flexDirection: 'row', height: 140, alignItems: 'flex-end', justifyContent: 'space-around' },
  barColumn: { alignItems: 'center', flex: 1 },
  barScore: { fontSize: 10, fontFamily: 'SourceSans3_600SemiBold', color: Colors.textSecondary, marginBottom: 4 },
  barTrack: {
    width: 28, height: 90, backgroundColor: Colors.surfaceContainerHighest,
    borderRadius: 4, overflow: 'hidden', justifyContent: 'flex-end',
  },
  barFill: { width: '100%', borderRadius: 4 },
  barLabel: { fontSize: 10, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary, marginTop: 6, textAlign: 'center' },
  sectionHeader: { paddingHorizontal: 16, marginBottom: 12 },
  loadingWrap: { alignItems: 'center', paddingVertical: 40, gap: 12 },
  loadingText: { fontSize: 14, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  empty: { alignItems: 'center', paddingVertical: 48, gap: 10 },
  emptyTitle: { fontSize: 18, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary },
  emptyText: { fontSize: 14, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary, textAlign: 'center', maxWidth: 260 },
  resultsList: { paddingHorizontal: 16, gap: 10 },
  resultCard: {
    backgroundColor: Colors.surfaceCard, borderRadius: Colors.radiusLg, padding: 14,
    borderWidth: 1, borderColor: Colors.borderSubtle, marginBottom: 10,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.04, shadowRadius: 4, elevation: 1,
  },
  resultCardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 10 },
  gradeCircle: {
    width: 44, height: 44, borderRadius: 22, borderWidth: 2,
    alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  gradeText: { fontSize: 14, fontFamily: 'Lexend_700Bold' },
  resultInfo: { flex: 1 },
  resultSubject: {
    fontSize: 11, fontFamily: 'SourceSans3_600SemiBold', color: Colors.textSecondary,
    letterSpacing: 0.3, textTransform: 'uppercase', marginBottom: 2,
  },
  resultTitle: { fontSize: 15, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary, marginBottom: 4 },
  resultMeta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  resultMetaText: { fontSize: 11, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  resultScore: { alignItems: 'flex-end', gap: 4 },
  resultScoreNum: { fontSize: 18, fontFamily: 'Lexend_700Bold' },
  scoreTrack: {
    height: 4, backgroundColor: Colors.surfaceContainerHighest,
    borderRadius: Colors.radiusFull, overflow: 'hidden', marginBottom: 2,
  },
  scoreFill: { height: 4, borderRadius: Colors.radiusFull },
  expandedDetails: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: Colors.borderSubtle },
  detailRow: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: 4 },
  detailItem: { alignItems: 'center', gap: 4 },
  detailLabel: { fontSize: 11, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  detailValue: { fontSize: 18, fontFamily: 'Lexend_700Bold' },
});
