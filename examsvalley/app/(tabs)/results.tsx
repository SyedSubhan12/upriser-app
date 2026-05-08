import React, { useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/colors';

const RESULTS = [
  {
    id: '1',
    subject: 'Chemistry 201',
    title: 'Organic Synthesis & Reactions',
    score: 87,
    total: 100,
    correct: 26,
    totalQ: 30,
    date: 'May 6, 2026',
    timeTaken: '38 min',
    grade: 'B+',
    gradeColor: Colors.secondary,
  },
  {
    id: '2',
    subject: 'Mathematics',
    title: 'Advanced Calculus - Chapter 4',
    score: 95,
    total: 100,
    correct: 19,
    totalQ: 20,
    date: 'May 3, 2026',
    timeTaken: '28 min',
    grade: 'A',
    gradeColor: Colors.accentSuccess,
  },
  {
    id: '3',
    subject: 'Physics 102',
    title: 'Kinematics Basics',
    score: 70,
    total: 100,
    correct: 7,
    totalQ: 10,
    date: 'Apr 29, 2026',
    timeTaken: '14 min',
    grade: 'C+',
    gradeColor: Colors.accentWarning,
  },
  {
    id: '4',
    subject: 'Biology 101',
    title: 'Cell Structure & Function',
    score: 60,
    total: 100,
    correct: 9,
    totalQ: 15,
    date: 'Apr 22, 2026',
    timeTaken: '19 min',
    grade: 'D+',
    gradeColor: Colors.accentError,
  },
  {
    id: '5',
    subject: 'History',
    title: 'World War II Events',
    score: 83,
    total: 100,
    correct: 15,
    totalQ: 18,
    date: 'Apr 18, 2026',
    timeTaken: '22 min',
    grade: 'B',
    gradeColor: Colors.secondary,
  },
];

const STATS = [
  { label: 'Quizzes Taken', value: '24', icon: 'checkmark-circle-outline', color: Colors.primary },
  { label: 'Avg. Score', value: '79%', icon: 'trending-up-outline', color: Colors.secondary },
  { label: 'Best Score', value: '95%', icon: 'trophy-outline', color: Colors.accentWarning },
  { label: 'Study Streak', value: '7d', icon: 'flame-outline', color: Colors.accentError },
];

export default function ResultsScreen() {
  const insets = useSafeAreaInsets();
  const [expandedId, setExpandedId] = useState<string | null>(null);

  return (
    <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 0) }]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>My Results</Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>
        {/* Stats Grid */}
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

        {/* Performance Bar Chart */}
        <View style={styles.chartSection}>
          <Text style={styles.sectionTitle}>Recent Performance</Text>
          <View style={styles.barChart}>
            {RESULTS.slice(0, 5).reverse().map((r, i) => (
              <View key={r.id} style={styles.barColumn}>
                <Text style={styles.barScore}>{r.score}%</Text>
                <View style={styles.barTrack}>
                  <View style={[styles.barFill, {
                    height: `${r.score}%`,
                    backgroundColor: r.score >= 90 ? Colors.accentSuccess : r.score >= 75 ? Colors.secondary : r.score >= 60 ? Colors.accentWarning : Colors.accentError,
                  }]} />
                </View>
                <Text style={styles.barLabel} numberOfLines={2}>{r.subject.split(' ')[0]}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Results List */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Quiz History</Text>
        </View>
        <View style={styles.resultsList}>
          {RESULTS.map(result => (
            <TouchableOpacity
              key={result.id}
              style={styles.resultCard}
              onPress={() => setExpandedId(expandedId === result.id ? null : result.id)}
              activeOpacity={0.85}
            >
              <View style={styles.resultCardTop}>
                <View style={[styles.gradeCircle, { borderColor: result.gradeColor }]}>
                  <Text style={[styles.gradeText, { color: result.gradeColor }]}>{result.grade}</Text>
                </View>
                <View style={styles.resultInfo}>
                  <Text style={styles.resultSubject}>{result.subject}</Text>
                  <Text style={styles.resultTitle} numberOfLines={1}>{result.title}</Text>
                  <View style={styles.resultMeta}>
                    <Ionicons name="calendar-outline" size={11} color={Colors.textSecondary} />
                    <Text style={styles.resultMetaText}>{result.date}</Text>
                    <Ionicons name="time-outline" size={11} color={Colors.textSecondary} style={{ marginLeft: 8 }} />
                    <Text style={styles.resultMetaText}>{result.timeTaken}</Text>
                  </View>
                </View>
                <View style={styles.resultScore}>
                  <Text style={[styles.resultScoreNum, { color: result.gradeColor }]}>{result.score}%</Text>
                  <Ionicons
                    name={expandedId === result.id ? 'chevron-up' : 'chevron-down'}
                    size={14}
                    color={Colors.outlineVariant}
                  />
                </View>
              </View>

              {/* Progress Bar */}
              <View style={styles.scoreTrack}>
                <View style={[styles.scoreFill, { width: `${result.score}%`, backgroundColor: result.gradeColor }]} />
              </View>

              {/* Expanded Details */}
              {expandedId === result.id && (
                <View style={styles.expandedDetails}>
                  <View style={styles.detailRow}>
                    <View style={styles.detailItem}>
                      <Text style={styles.detailLabel}>Correct</Text>
                      <Text style={[styles.detailValue, { color: Colors.accentSuccess }]}>{result.correct}/{result.totalQ}</Text>
                    </View>
                    <View style={styles.detailItem}>
                      <Text style={styles.detailLabel}>Incorrect</Text>
                      <Text style={[styles.detailValue, { color: Colors.accentError }]}>{result.totalQ - result.correct}/{result.totalQ}</Text>
                    </View>
                    <View style={styles.detailItem}>
                      <Text style={styles.detailLabel}>Score</Text>
                      <Text style={[styles.detailValue, { color: result.gradeColor }]}>{result.score}%</Text>
                    </View>
                  </View>
                  <TouchableOpacity style={styles.reviewBtn}>
                    <Ionicons name="eye-outline" size={15} color={Colors.primary} />
                    <Text style={styles.reviewBtnText}>Review Answers</Text>
                  </TouchableOpacity>
                </View>
              )}
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.surfaceBackground },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderSubtle,
  },
  headerTitle: { fontSize: 22, fontFamily: 'Lexend_700Bold', color: Colors.textPrimary },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 16,
    gap: 10,
  },
  statCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: Colors.surfaceCard,
    borderRadius: Colors.radiusMd,
    padding: 14,
    alignItems: 'flex-start',
    gap: 8,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  statIconWrap: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  statValue: { fontSize: 22, fontFamily: 'Lexend_700Bold', color: Colors.textPrimary },
  statLabel: { fontSize: 12, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  chartSection: {
    marginHorizontal: 16,
    marginBottom: 16,
    backgroundColor: Colors.surfaceCard,
    borderRadius: Colors.radiusLg,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  sectionTitle: { fontSize: 17, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary, marginBottom: 16 },
  barChart: {
    flexDirection: 'row',
    height: 140,
    alignItems: 'flex-end',
    justifyContent: 'space-around',
  },
  barColumn: { alignItems: 'center', flex: 1 },
  barScore: { fontSize: 10, fontFamily: 'SourceSans3_600SemiBold', color: Colors.textSecondary, marginBottom: 4 },
  barTrack: {
    width: 28,
    height: 90,
    backgroundColor: Colors.surfaceContainerHighest,
    borderRadius: 4,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  barFill: { width: '100%', borderRadius: 4 },
  barLabel: {
    fontSize: 10,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.textSecondary,
    marginTop: 6,
    textAlign: 'center',
  },
  sectionHeader: { paddingHorizontal: 16, marginBottom: 12 },
  resultsList: { paddingHorizontal: 16, gap: 10 },
  resultCard: {
    backgroundColor: Colors.surfaceCard,
    borderRadius: Colors.radiusLg,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  resultCardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 10 },
  gradeCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  gradeText: { fontSize: 14, fontFamily: 'Lexend_700Bold' },
  resultInfo: { flex: 1 },
  resultSubject: {
    fontSize: 11,
    fontFamily: 'SourceSans3_600SemiBold',
    color: Colors.textSecondary,
    letterSpacing: 0.3,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  resultTitle: { fontSize: 15, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary, marginBottom: 4 },
  resultMeta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  resultMetaText: { fontSize: 11, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  resultScore: { alignItems: 'flex-end', gap: 4 },
  resultScoreNum: { fontSize: 18, fontFamily: 'Lexend_700Bold' },
  scoreTrack: {
    height: 4,
    backgroundColor: Colors.surfaceContainerHighest,
    borderRadius: Colors.radiusFull,
    overflow: 'hidden',
    marginBottom: 2,
  },
  scoreFill: { height: 4, borderRadius: Colors.radiusFull },
  expandedDetails: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.borderSubtle,
  },
  detailRow: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: 12 },
  detailItem: { alignItems: 'center', gap: 4 },
  detailLabel: { fontSize: 11, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  detailValue: { fontSize: 18, fontFamily: 'Lexend_700Bold' },
  reviewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: Colors.primary,
    borderRadius: Colors.radiusMd,
    paddingVertical: 10,
  },
  reviewBtnText: { fontSize: 14, fontFamily: 'SourceSans3_600SemiBold', color: Colors.primary },
});
