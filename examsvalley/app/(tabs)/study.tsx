import React, { useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/colors';

const COURSES = [
  {
    id: '1',
    subject: 'Mathematics',
    title: 'Advanced Calculus',
    description: 'Derivatives, integrals, and limit theorems',
    module: 'Chapter 4',
    progress: 65,
    lessons: 12,
    duration: '4h 30m',
    icon: 'calculator-outline',
    iconColor: Colors.tertiary,
    bgColor: Colors.tertiary + '18',
  },
  {
    id: '2',
    subject: 'Biology',
    title: 'Biology 101',
    description: 'Cellular Structures & Processes',
    module: 'Module 2',
    progress: 30,
    lessons: 8,
    duration: '2h 15m',
    icon: 'leaf-outline',
    iconColor: Colors.secondary,
    bgColor: Colors.secondary + '18',
  },
  {
    id: '3',
    subject: 'Computer Science',
    title: 'Intro to Computer Science',
    description: 'Algorithms, data structures, and programming paradigms',
    module: 'Module 3',
    progress: 75,
    lessons: 15,
    duration: '6h 00m',
    icon: 'code-slash-outline',
    iconColor: Colors.primary,
    bgColor: Colors.primary + '18',
  },
  {
    id: '4',
    subject: 'Economics',
    title: 'Macroeconomic Theories',
    description: 'DSGE models, inflation, and fiscal policy',
    module: 'Chapter 1',
    progress: 10,
    lessons: 10,
    duration: '3h 45m',
    icon: 'trending-up-outline',
    iconColor: Colors.accentWarning,
    bgColor: Colors.accentWarning + '18',
  },
];

const FEATURED_LESSON = {
  id: '1',
  title: 'Advanced Macroeconomic Theories',
  subtitle: 'DSGE Models & Policy Impact',
  instructor: 'Dr. Sarah Jenkins',
  duration: '35 mins',
  module: 'Economics · Module 1',
};

export default function StudyScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'courses' | 'materials'>('courses');

  return (
    <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 0) }]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>ExamsValley</Text>
        <TouchableOpacity style={styles.iconBtn} onPress={() => router.push('/announcements')}>
          <Ionicons name="notifications-outline" size={22} color={Colors.primary} />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>
        {/* Hero */}
        <View style={styles.hero}>
          <Text style={styles.heroTitle}>Continue Learning</Text>
          <Text style={styles.heroSubtitle}>Pick up where you left off</Text>
        </View>

        {/* Featured Lesson */}
        <TouchableOpacity style={styles.featuredCard} activeOpacity={0.9}>
          <View style={styles.featuredOverlay}>
            <View style={styles.featuredBadge}>
              <Ionicons name="play-circle" size={14} color={Colors.onPrimary} />
              <Text style={styles.featuredBadgeText}>NOW PLAYING</Text>
            </View>
            <Text style={styles.featuredModule}>{FEATURED_LESSON.module}</Text>
            <Text style={styles.featuredTitle}>{FEATURED_LESSON.title}</Text>
            <Text style={styles.featuredSubtitle}>{FEATURED_LESSON.subtitle}</Text>
            <View style={styles.featuredMeta}>
              <View style={styles.metaItem}>
                <Ionicons name="time-outline" size={13} color='rgba(255,255,255,0.8)' />
                <Text style={styles.metaText}>{FEATURED_LESSON.duration}</Text>
              </View>
              <View style={styles.metaItem}>
                <Ionicons name="person-outline" size={13} color='rgba(255,255,255,0.8)' />
                <Text style={styles.metaText}>{FEATURED_LESSON.instructor}</Text>
              </View>
            </View>
          </View>
          <View style={styles.playBtn}>
            <Ionicons name="play" size={26} color={Colors.primary} />
          </View>
        </TouchableOpacity>

        {/* Tab Toggle */}
        <View style={styles.tabToggle}>
          <TouchableOpacity
            style={[styles.tabBtn, activeTab === 'courses' && styles.tabBtnActive]}
            onPress={() => setActiveTab('courses')}
          >
            <Text style={[styles.tabBtnText, activeTab === 'courses' && styles.tabBtnTextActive]}>My Courses</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabBtn, activeTab === 'materials' && styles.tabBtnActive]}
            onPress={() => setActiveTab('materials')}
          >
            <Text style={[styles.tabBtnText, activeTab === 'materials' && styles.tabBtnTextActive]}>Materials</Text>
          </TouchableOpacity>
        </View>

        {/* Course List */}
        {activeTab === 'courses' && (
          <View style={styles.courseList}>
            {COURSES.map(course => (
              <TouchableOpacity key={course.id} style={styles.courseCard} activeOpacity={0.85}>
                <View style={styles.courseCardTop}>
                  <View style={[styles.courseIcon, { backgroundColor: course.bgColor }]}>
                    <Ionicons name={course.icon as any} size={22} color={course.iconColor} />
                  </View>
                  <View style={styles.moduleBadge}>
                    <Text style={styles.moduleBadgeText}>{course.module}</Text>
                  </View>
                </View>
                <Text style={styles.courseSubject}>{course.subject}</Text>
                <Text style={styles.courseTitle}>{course.title}</Text>
                <Text style={styles.courseDesc}>{course.description}</Text>
                <View style={styles.courseMeta}>
                  <View style={styles.metaItem}>
                    <Ionicons name="play-circle-outline" size={13} color={Colors.textSecondary} />
                    <Text style={styles.metaTextDark}>{course.lessons} lessons</Text>
                  </View>
                  <View style={styles.metaItem}>
                    <Ionicons name="time-outline" size={13} color={Colors.textSecondary} />
                    <Text style={styles.metaTextDark}>{course.duration}</Text>
                  </View>
                </View>
                <View style={styles.progressSection}>
                  <View style={styles.progressLabelRow}>
                    <Text style={styles.progressLabel}>Progress</Text>
                    <Text style={styles.progressPct}>{course.progress}%</Text>
                  </View>
                  <View style={styles.progressTrack}>
                    <View style={[styles.progressFill, { width: `${course.progress}%` }]} />
                  </View>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {activeTab === 'materials' && (
          <View style={styles.materialsSection}>
            {[
              { name: 'Lecture Slides - Advanced Calculus', size: '2.4 MB', type: 'PDF', color: Colors.accentError },
              { name: 'Biology Lab Manual', size: '5.1 MB', type: 'PDF', color: Colors.accentError },
              { name: 'CS101 Practice Problems', size: '890 KB', type: 'DOC', color: Colors.primary },
              { name: 'Economics Formula Sheet', size: '340 KB', type: 'PDF', color: Colors.accentError },
              { name: 'Intro to CS - Video Lecture', size: '120 MB', type: 'MP4', color: Colors.secondary },
            ].map((m, i) => (
              <TouchableOpacity key={i} style={styles.materialRow} activeOpacity={0.8}>
                <View style={[styles.materialIcon, { backgroundColor: m.color + '18' }]}>
                  <Ionicons
                    name={m.type === 'MP4' ? 'videocam-outline' : m.type === 'DOC' ? 'document-text-outline' : 'document-outline'}
                    size={20}
                    color={m.color}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.materialName}>{m.name}</Text>
                  <Text style={styles.materialMeta}>{m.size} · {m.type}</Text>
                </View>
                <Ionicons name="cloud-download-outline" size={20} color={Colors.primary} />
              </TouchableOpacity>
            ))}
          </View>
        )}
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
    paddingVertical: 12,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderSubtle,
  },
  headerTitle: { fontSize: 20, fontFamily: 'Lexend_700Bold', color: Colors.primary },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  hero: { paddingHorizontal: 16, paddingTop: 20, paddingBottom: 4 },
  heroTitle: { fontSize: 28, fontFamily: 'Lexend_700Bold', color: Colors.onSurface, marginBottom: 4 },
  heroSubtitle: { fontSize: 15, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary, marginBottom: 16 },
  featuredCard: {
    marginHorizontal: 16,
    marginBottom: 20,
    borderRadius: Colors.radiusLg,
    backgroundColor: Colors.primary,
    overflow: 'hidden',
    height: 180,
    justifyContent: 'flex-end',
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
  },
  featuredOverlay: { padding: 16 },
  featuredBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 8,
  },
  featuredBadgeText: {
    fontSize: 10,
    fontFamily: 'SourceSans3_600SemiBold',
    color: Colors.onPrimary,
    letterSpacing: 1,
    opacity: 0.85,
  },
  featuredModule: {
    fontSize: 12,
    fontFamily: 'SourceSans3_600SemiBold',
    color: 'rgba(255,255,255,0.7)',
    marginBottom: 4,
    letterSpacing: 0.3,
  },
  featuredTitle: { fontSize: 18, fontFamily: 'Lexend_700Bold', color: Colors.onPrimary, marginBottom: 4 },
  featuredSubtitle: { fontSize: 13, fontFamily: 'SourceSans3_400Regular', color: 'rgba(255,255,255,0.8)', marginBottom: 10 },
  featuredMeta: { flexDirection: 'row', gap: 16 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 12, fontFamily: 'SourceSans3_400Regular', color: 'rgba(255,255,255,0.8)' },
  metaTextDark: { fontSize: 12, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  playBtn: {
    position: 'absolute',
    top: 16,
    right: 16,
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: Colors.onPrimary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 4,
  },
  tabToggle: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginBottom: 16,
    backgroundColor: Colors.surfaceContainerLow,
    borderRadius: Colors.radiusMd,
    padding: 4,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: Colors.radius,
  },
  tabBtnActive: { backgroundColor: Colors.surfaceCard, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 4, elevation: 1 },
  tabBtnText: { fontSize: 14, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurfaceVariant },
  tabBtnTextActive: { color: Colors.textPrimary },
  courseList: { paddingHorizontal: 16, gap: 12 },
  courseCard: {
    backgroundColor: Colors.surfaceCard,
    borderRadius: Colors.radiusLg,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
    marginBottom: 12,
  },
  courseCardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  courseIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  moduleBadge: {
    backgroundColor: Colors.surfaceContainerHighest,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Colors.radiusFull,
  },
  moduleBadgeText: { fontSize: 11, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurfaceVariant },
  courseSubject: {
    fontSize: 11,
    fontFamily: 'SourceSans3_600SemiBold',
    color: Colors.textSecondary,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  courseTitle: { fontSize: 17, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary, marginBottom: 4 },
  courseDesc: { fontSize: 13, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary, marginBottom: 12 },
  courseMeta: { flexDirection: 'row', gap: 16, marginBottom: 12 },
  progressSection: { gap: 4 },
  progressLabelRow: { flexDirection: 'row', justifyContent: 'space-between' },
  progressLabel: { fontSize: 11, fontFamily: 'SourceSans3_600SemiBold', color: Colors.textSecondary },
  progressPct: { fontSize: 11, fontFamily: 'SourceSans3_600SemiBold', color: Colors.textSecondary },
  progressTrack: {
    height: 6,
    backgroundColor: Colors.surfaceContainerHighest,
    borderRadius: Colors.radiusFull,
    overflow: 'hidden',
  },
  progressFill: { height: 6, backgroundColor: Colors.secondary, borderRadius: Colors.radiusFull },
  materialsSection: { paddingHorizontal: 16, gap: 8 },
  materialRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.surfaceCard,
    borderRadius: Colors.radiusMd,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    marginBottom: 8,
  },
  materialIcon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  materialName: { fontSize: 14, fontFamily: 'SourceSans3_600SemiBold', color: Colors.textPrimary, marginBottom: 2 },
  materialMeta: { fontSize: 12, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
});
