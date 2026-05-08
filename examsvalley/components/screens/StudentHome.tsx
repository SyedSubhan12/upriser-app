import React from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/context/AuthContext';
import { Colors } from '@/constants/colors';

const COURSES = [
  { id: '1', title: 'Advanced Calculus', subject: 'Derivatives & Integrals', module: 'Chapter 4', progress: 65, icon: 'calculator-outline', iconColor: Colors.tertiary },
  { id: '2', title: 'Biology 101', subject: 'Cellular Structures', module: 'Module 2', progress: 30, icon: 'leaf-outline', iconColor: Colors.secondary },
  { id: '3', title: 'CS Fundamentals', subject: 'Algorithms & Sorting', module: 'Module 5', progress: 80, icon: 'code-slash-outline', iconColor: Colors.primary },
];

const CATEGORIES = [
  { name: 'Mathematics', icon: 'calculator-outline', color: Colors.tertiary, bg: Colors.tertiary + '18' },
  { name: 'Science', icon: 'flask-outline', color: Colors.secondary, bg: Colors.secondary + '18' },
  { name: 'English', icon: 'book-outline', color: Colors.accentWarning, bg: Colors.accentWarning + '18' },
  { name: 'History', icon: 'earth-outline', color: Colors.primary, bg: Colors.primary + '18' },
];

export default function StudentHome() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const firstName = user?.name?.split(' ')[0] ?? 'Student';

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
          <View style={styles.notifDot} />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: Platform.OS === 'web' ? 34 : 100 }}>
        {/* Welcome */}
        <View style={styles.welcomeSection}>
          <Text style={styles.welcomeTitle}>Welcome back, {firstName}!</Text>
          <Text style={styles.welcomeSubtitle}>Ready to ace your exams today?</Text>
        </View>

        {/* Daily Quiz CTA */}
        <TouchableOpacity
          style={styles.dailyQuizCard}
          onPress={() => router.push('/quiz/1')}
          activeOpacity={0.9}
        >
          <View style={styles.dailyQuizContent}>
            <View style={styles.dailyQuizBadge}>
              <Ionicons name="flash" size={12} color={Colors.primary} />
              <Text style={styles.dailyQuizBadgeText}>DAILY CHALLENGE</Text>
            </View>
            <Text style={styles.dailyQuizTitle}>Daily Math Challenge</Text>
            <Text style={styles.dailyQuizDesc}>Test your skills and earn points.</Text>
            <View style={styles.dailyQuizBtn}>
              <Text style={styles.dailyQuizBtnText}>Start Quiz</Text>
              <Ionicons name="arrow-forward" size={14} color={Colors.primary} />
            </View>
          </View>
          <View style={styles.dailyQuizIcon}>
            <Ionicons name="help-circle" size={64} color='rgba(255,255,255,0.25)' />
          </View>
        </TouchableOpacity>

        {/* Continue Learning */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Continue Learning</Text>
          <TouchableOpacity>
            <Text style={styles.seeAll}>SEE ALL</Text>
          </TouchableOpacity>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.courseScroll}>
          {COURSES.map(course => (
            <TouchableOpacity key={course.id} style={styles.courseCard} activeOpacity={0.85}>
              <View style={styles.courseCardTop}>
                <View style={[styles.courseIcon, { backgroundColor: course.iconColor + '18' }]}>
                  <Ionicons name={course.icon as any} size={20} color={course.iconColor} />
                </View>
                <View style={styles.moduleBadge}>
                  <Text style={styles.moduleBadgeText}>{course.module}</Text>
                </View>
              </View>
              <Text style={styles.courseTitle}>{course.title}</Text>
              <Text style={styles.courseSubject}>{course.subject}</Text>
              <View style={styles.progressSection}>
                <View style={styles.progressLabelRow}>
                  <Text style={styles.progressLabel}>Progress</Text>
                  <Text style={styles.progressPct}>{course.progress}%</Text>
                </View>
                <View style={styles.progressTrack}>
                  <View style={[styles.progressFill, { width: `${course.progress}%` as any }]} />
                </View>
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Popular Categories */}
        <View style={[styles.sectionHeader, { marginTop: 4 }]}>
          <Text style={styles.sectionTitle}>Popular Categories</Text>
        </View>
        <View style={styles.categoriesGrid}>
          {CATEGORIES.map((cat, i) => (
            <TouchableOpacity key={i} style={[styles.categoryCard, { backgroundColor: Colors.surfaceCard }]} activeOpacity={0.8}>
              <View style={[styles.categoryIconWrap, { backgroundColor: cat.bg }]}>
                <Ionicons name={cat.icon as any} size={26} color={cat.color} />
              </View>
              <Text style={styles.categoryName}>{cat.name}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Stats Row */}
        <View style={styles.statsSection}>
          <Text style={styles.sectionTitle}>My Progress</Text>
          <View style={styles.statsRow}>
            <View style={[styles.statCard, { backgroundColor: Colors.primary + '0D' }]}>
              <Text style={[styles.statValue, { color: Colors.primary }]}>24</Text>
              <Text style={styles.statLabel}>Quizzes</Text>
            </View>
            <View style={[styles.statCard, { backgroundColor: Colors.secondary + '0D' }]}>
              <Text style={[styles.statValue, { color: Colors.secondary }]}>79%</Text>
              <Text style={styles.statLabel}>Avg Score</Text>
            </View>
            <View style={[styles.statCard, { backgroundColor: Colors.accentWarning + '0D' }]}>
              <Text style={[styles.statValue, { color: Colors.accentWarning }]}>7</Text>
              <Text style={styles.statLabel}>Day Streak</Text>
            </View>
          </View>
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
  notifBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', position: 'relative' },
  notifDot: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.accentError,
    borderWidth: 1.5,
    borderColor: Colors.surface,
  },
  welcomeSection: { paddingHorizontal: 16, paddingTop: 20, paddingBottom: 16 },
  welcomeTitle: { fontSize: 28, fontFamily: 'Lexend_700Bold', color: Colors.textPrimary, marginBottom: 4 },
  welcomeSubtitle: { fontSize: 15, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  dailyQuizCard: {
    marginHorizontal: 16,
    marginBottom: 24,
    borderRadius: Colors.radiusLg,
    backgroundColor: Colors.primary,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    overflow: 'hidden',
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
  },
  dailyQuizContent: { flex: 1 },
  dailyQuizBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Colors.radiusFull,
    marginBottom: 10,
  },
  dailyQuizBadgeText: { fontSize: 10, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onPrimary, letterSpacing: 1 },
  dailyQuizTitle: { fontSize: 18, fontFamily: 'Lexend_700Bold', color: Colors.onPrimary, marginBottom: 4 },
  dailyQuizDesc: { fontSize: 13, fontFamily: 'SourceSans3_400Regular', color: 'rgba(255,255,255,0.85)', marginBottom: 14 },
  dailyQuizBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.onPrimary,
    alignSelf: 'flex-start',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: Colors.radiusFull,
  },
  dailyQuizBtnText: { fontSize: 13, fontFamily: 'SourceSans3_600SemiBold', color: Colors.primary },
  dailyQuizIcon: { position: 'absolute', right: -8, top: -8, opacity: 0.3 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  sectionTitle: { fontSize: 17, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary },
  seeAll: { fontSize: 11, fontFamily: 'SourceSans3_600SemiBold', color: Colors.primary, letterSpacing: 0.5 },
  courseScroll: { paddingHorizontal: 16, gap: 12, paddingBottom: 4, marginBottom: 20 },
  courseCard: {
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
  courseCardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 },
  courseIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  moduleBadge: {
    backgroundColor: Colors.surfaceContainerHighest,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Colors.radiusFull,
  },
  moduleBadgeText: { fontSize: 10, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurfaceVariant },
  courseTitle: { fontSize: 15, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary, marginBottom: 2 },
  courseSubject: { fontSize: 12, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary, marginBottom: 12 },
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
  categoriesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 12,
    gap: 8,
    marginBottom: 20,
  },
  categoryCard: {
    flex: 1,
    minWidth: '45%',
    borderRadius: Colors.radiusMd,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
    gap: 10,
  },
  categoryIconWrap: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  categoryName: { fontSize: 14, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary, textAlign: 'center' },
  statsSection: { paddingHorizontal: 16, marginBottom: 8 },
  statsRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  statCard: {
    flex: 1,
    borderRadius: Colors.radiusMd,
    padding: 14,
    alignItems: 'center',
    gap: 4,
  },
  statValue: { fontSize: 22, fontFamily: 'Lexend_700Bold' },
  statLabel: { fontSize: 11, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
});
