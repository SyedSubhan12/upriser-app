import React from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/context/AuthContext';
import { Colors } from '@/constants/colors';

const CLASSES = [
  { id: '1', code: 'CS101', title: 'Intro to Computer Science', progress: 75, students: 42, tag: 'Module 3', tagColor: Colors.primaryFixed, tagTextColor: Colors.onPrimaryFixed },
  { id: '2', code: 'MATH202', title: 'Advanced Calculus', progress: 40, students: 28, tag: 'Module 1', tagColor: Colors.tertiaryContainer, tagTextColor: Colors.onTertiary },
  { id: '3', code: 'BIO110', title: 'Biology Fundamentals', progress: 60, students: 35, tag: 'Chapter 2', tagColor: Colors.secondaryContainer, tagTextColor: Colors.onSecondaryContainer },
];

const SUBMISSIONS = [
  { id: '1', student: 'John Doe', initials: 'JD', course: 'CS101 - Assignment 2', avatarBg: Colors.primaryContainer, avatarColor: Colors.onPrimaryFixed },
  { id: '2', student: 'Alice Smith', initials: 'AS', course: 'MATH202 - Midterm', avatarBg: Colors.tertiaryContainer, avatarColor: Colors.onTertiaryContainer },
  { id: '3', student: 'Bob Johnson', initials: 'BJ', course: 'CS101 - Quiz 1', avatarBg: Colors.secondaryContainer, avatarColor: Colors.onSecondaryContainer },
  { id: '4', student: 'Mary Wilson', initials: 'MW', course: 'BIO110 - Lab Report', avatarBg: Colors.primaryFixed, avatarColor: Colors.onPrimaryFixed },
];

const SESSIONS = [
  { id: '1', title: 'CS101 Office Hours', time: '14:00 - 15:30', month: 'OCT', day: '24', borderColor: Colors.accentWarning, icon: 'calendar-outline' },
  { id: '2', title: 'MATH202 Live Q&A', time: '10:00 - 11:00', month: 'OCT', day: '25', borderColor: Colors.secondary, icon: 'videocam-outline' },
];

const BAR_DATA = [40, 60, 55, 80, 95];

export default function EducatorDashboard() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const firstName = user?.name?.split(' ').slice(-1)[0] ?? 'Educator';

  return (
    <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 0) }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.menuBtn}>
          <Ionicons name="menu" size={24} color={Colors.onSurfaceVariant} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>ExamsValley</Text>
        <TouchableOpacity style={styles.notifBtn} onPress={() => router.push('/announcements')}>
          <Ionicons name="notifications-outline" size={22} color={Colors.primary} />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: Platform.OS === 'web' ? 34 : 100 }}>
        {/* Welcome */}
        <View style={styles.welcomeCard}>
          <View style={{ flex: 1 }}>
            <Text style={styles.welcomeTitle}>Welcome back, Dr. {firstName}</Text>
            <Text style={styles.welcomeSubtitle}>12 ungraded submissions · 2 upcoming sessions today</Text>
          </View>
          <TouchableOpacity style={styles.createBtn}>
            <Ionicons name="add" size={18} color={Colors.onPrimary} />
            <Text style={styles.createBtnText}>Create</Text>
          </TouchableOpacity>
        </View>

        {/* Active Classes */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Active Classes</Text>
          <TouchableOpacity><Text style={styles.viewAll}>VIEW ALL</Text></TouchableOpacity>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.classScroll}>
          {CLASSES.map(cls => (
            <TouchableOpacity key={cls.id} style={styles.classCard} activeOpacity={0.85}>
              <View style={styles.classCardTop}>
                <View style={[styles.classBadge, { backgroundColor: cls.tagColor }]}>
                  <Text style={[styles.classBadgeText, { color: cls.tagTextColor }]}>{cls.code}</Text>
                </View>
                <View style={styles.moreBtn}>
                  <Ionicons name="ellipsis-vertical" size={16} color={Colors.textSecondary} />
                </View>
              </View>
              <Text style={styles.classTitle}>{cls.title}</Text>
              <View style={styles.classMeta}>
                <Ionicons name="people-outline" size={13} color={Colors.textSecondary} />
                <Text style={styles.classMetaText}>{cls.students} students</Text>
              </View>
              <View style={styles.progressSection}>
                <View style={styles.progressLabelRow}>
                  <Text style={styles.progressLabel}>{cls.tag} Progress</Text>
                  <Text style={styles.progressPct}>{cls.progress}%</Text>
                </View>
                <View style={styles.progressTrack}>
                  <View style={[styles.progressFill, { width: `${cls.progress}%` as any }]} />
                </View>
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Needs Grading */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Needs Grading</Text>
          <View style={styles.pendingBadge}>
            <Text style={styles.pendingBadgeText}>12 PENDING</Text>
          </View>
        </View>
        <View style={styles.gradingCard}>
          {SUBMISSIONS.map(sub => (
            <TouchableOpacity key={sub.id} style={styles.submissionRow} activeOpacity={0.8}>
              <View style={[styles.submissionAvatar, { backgroundColor: sub.avatarBg }]}>
                <Text style={[styles.submissionInitials, { color: sub.avatarColor }]}>{sub.initials}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.submissionStudent}>{sub.student}</Text>
                <Text style={styles.submissionCourse}>{sub.course}</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={Colors.outlineVariant} />
            </TouchableOpacity>
          ))}
          <TouchableOpacity style={styles.gradeAllBtn}>
            <Text style={styles.gradeAllBtnText}>Grade All</Text>
          </TouchableOpacity>
        </View>

        {/* Student Engagement Chart */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Student Engagement</Text>
          <View style={styles.periodToggle}>
            <Text style={styles.periodBtnText}>MONTH</Text>
          </View>
        </View>
        <View style={styles.chartCard}>
          <View style={styles.barChart}>
            {BAR_DATA.map((val, i) => (
              <View key={i} style={styles.barColumn}>
                <Text style={styles.barLabel}>{val}%</Text>
                <View style={styles.barTrack}>
                  <View style={[styles.barFill, {
                    height: `${val}%` as any,
                    opacity: 0.3 + (i / BAR_DATA.length) * 0.7,
                  }]} />
                </View>
                <Text style={styles.barXLabel}>W{i + 1}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Upcoming Sessions */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Upcoming Sessions</Text>
        </View>
        <View style={styles.sessionsCard}>
          {SESSIONS.map(session => (
            <View key={session.id} style={[styles.sessionRow, { borderLeftColor: session.borderColor }]}>
              <View style={styles.sessionDate}>
                <Text style={[styles.sessionMonth, { color: session.borderColor }]}>{session.month}</Text>
                <Text style={styles.sessionDay}>{session.day}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.sessionTitle}>{session.title}</Text>
                <View style={styles.sessionTime}>
                  <Ionicons name={session.icon as any} size={12} color={Colors.textSecondary} />
                  <Text style={styles.sessionTimeText}>{session.time}</Text>
                </View>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.surfaceBackground },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    height: 56,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderSubtle,
  },
  menuBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 20, fontFamily: 'Lexend_700Bold', color: Colors.primary },
  notifBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  welcomeCard: {
    margin: 16,
    backgroundColor: Colors.surfaceCard,
    borderRadius: Colors.radiusLg,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
    gap: 12,
  },
  welcomeTitle: { fontSize: 20, fontFamily: 'Lexend_700Bold', color: Colors.textPrimary, marginBottom: 4, flexShrink: 1 },
  welcomeSubtitle: { fontSize: 13, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  createBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: Colors.radiusFull,
    flexShrink: 0,
  },
  createBtnText: { fontSize: 14, fontFamily: 'Lexend_600SemiBold', color: Colors.onPrimary },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  sectionTitle: { fontSize: 17, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary },
  viewAll: { fontSize: 11, fontFamily: 'SourceSans3_600SemiBold', color: Colors.primary, letterSpacing: 0.5 },
  classScroll: { paddingHorizontal: 16, gap: 12, paddingBottom: 4, marginBottom: 20 },
  classCard: {
    width: 200,
    backgroundColor: Colors.surfaceCard,
    borderRadius: Colors.radiusLg,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  classCardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  classBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: Colors.radiusFull },
  classBadgeText: { fontSize: 11, fontFamily: 'SourceSans3_600SemiBold' },
  moreBtn: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  classTitle: { fontSize: 15, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary, marginBottom: 6 },
  classMeta: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 12 },
  classMetaText: { fontSize: 12, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  progressSection: { gap: 4 },
  progressLabelRow: { flexDirection: 'row', justifyContent: 'space-between' },
  progressLabel: { fontSize: 10, fontFamily: 'SourceSans3_600SemiBold', color: Colors.textSecondary },
  progressPct: { fontSize: 10, fontFamily: 'SourceSans3_600SemiBold', color: Colors.textSecondary },
  progressTrack: {
    height: 5,
    backgroundColor: Colors.surfaceContainerHighest,
    borderRadius: Colors.radiusFull,
    overflow: 'hidden',
  },
  progressFill: { height: 5, backgroundColor: Colors.secondary, borderRadius: Colors.radiusFull },
  pendingBadge: {
    backgroundColor: Colors.errorContainer,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Colors.radiusFull,
  },
  pendingBadgeText: { fontSize: 10, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onErrorContainer },
  gradingCard: {
    marginHorizontal: 16,
    backgroundColor: Colors.surfaceCard,
    borderRadius: Colors.radiusLg,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    marginBottom: 20,
    overflow: 'hidden',
  },
  submissionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderSubtle,
  },
  submissionAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submissionInitials: { fontSize: 15, fontFamily: 'Lexend_600SemiBold' },
  submissionStudent: { fontSize: 14, fontFamily: 'SourceSans3_600SemiBold', color: Colors.textPrimary },
  submissionCourse: { fontSize: 12, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  gradeAllBtn: {
    margin: 12,
    borderWidth: 1,
    borderColor: Colors.primary,
    borderRadius: Colors.radiusMd,
    paddingVertical: 12,
    alignItems: 'center',
  },
  gradeAllBtnText: { fontSize: 14, fontFamily: 'Lexend_600SemiBold', color: Colors.primary },
  periodToggle: {
    backgroundColor: Colors.primaryContainer,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: Colors.radiusFull,
  },
  periodBtnText: { fontSize: 11, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onPrimary, letterSpacing: 0.5 },
  chartCard: {
    marginHorizontal: 16,
    backgroundColor: Colors.surfaceCard,
    borderRadius: Colors.radiusLg,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    marginBottom: 20,
  },
  barChart: {
    flexDirection: 'row',
    height: 140,
    alignItems: 'flex-end',
    justifyContent: 'space-around',
  },
  barColumn: { alignItems: 'center', flex: 1 },
  barLabel: { fontSize: 10, fontFamily: 'SourceSans3_600SemiBold', color: Colors.textSecondary, marginBottom: 4 },
  barTrack: {
    width: 32,
    height: 100,
    backgroundColor: Colors.surfaceContainerHighest,
    borderRadius: 6,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  barFill: { width: '100%', backgroundColor: Colors.primary, borderRadius: 6 },
  barXLabel: { fontSize: 10, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary, marginTop: 6 },
  sessionsCard: {
    marginHorizontal: 16,
    backgroundColor: Colors.surfaceCard,
    borderRadius: Colors.radiusLg,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    marginBottom: 8,
    gap: 10,
  },
  sessionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.surfaceContainerLowest,
    borderRadius: Colors.radius,
    padding: 12,
    borderLeftWidth: 4,
  },
  sessionDate: {
    alignItems: 'center',
    backgroundColor: Colors.surfaceContainer,
    padding: 8,
    borderRadius: Colors.radius,
    minWidth: 44,
  },
  sessionMonth: { fontSize: 10, fontFamily: 'SourceSans3_600SemiBold', letterSpacing: 0.5 },
  sessionDay: { fontSize: 18, fontFamily: 'Lexend_700Bold', color: Colors.textPrimary },
  sessionTitle: { fontSize: 14, fontFamily: 'SourceSans3_600SemiBold', color: Colors.textPrimary, marginBottom: 4 },
  sessionTime: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  sessionTimeText: { fontSize: 12, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
});
