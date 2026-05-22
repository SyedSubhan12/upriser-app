import React from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, Platform,
  ActivityIndicator, Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/context/AuthContext';
import { Colors } from '@/constants/colors';
import { api, Quiz, Material, Assignment } from '@/lib/api';

const CARD_COLORS = [
  { tag: Colors.primaryFixed, tagText: Colors.onPrimaryFixed },
  { tag: Colors.tertiaryContainer, tagText: Colors.onTertiary },
  { tag: Colors.secondaryContainer, tagText: Colors.onSecondaryContainer },
  { tag: Colors.errorContainer, tagText: Colors.onErrorContainer },
];

function formatDate(d?: string) {
  if (!d) return '';
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export default function EducatorDashboard() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const firstName = user?.name?.split(' ').slice(-1)[0] ?? 'Educator';

  const { data: quizzes = [], isLoading: quizzesLoading } = useQuery<Quiz[]>({
    queryKey: ['teacher-quizzes', user?.id],
    queryFn: () => api.get<Quiz[]>('/api/teacher/quizzes'),
    enabled: !!user,
    staleTime: 2 * 60 * 1000,
  });

  const { data: materials = [], isLoading: materialsLoading } = useQuery<Material[]>({
    queryKey: ['teacher-materials', user?.id],
    queryFn: () => api.get<Material[]>('/api/teacher/materials'),
    enabled: !!user,
    staleTime: 2 * 60 * 1000,
  });

  const { data: assignments = [], isLoading: assignmentsLoading } = useQuery<Assignment[]>({
    queryKey: ['teacher-assignments', user?.id],
    queryFn: () => api.get<Assignment[]>('/api/teacher/assignments'),
    enabled: !!user,
    staleTime: 2 * 60 * 1000,
  });

  const activeQuizzes = quizzes.filter(q => q.isActive || q.isPublished);
  const pendingMaterials = materials.filter(m => m.status === 'pending');
  const upcomingAssignments = [...assignments]
    .filter(a => a.isActive !== false)
    .sort((a, b) => {
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
    })
    .slice(0, 5);
  const recentQuizzes = [...quizzes].sort((a, b) =>
    new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
  ).slice(0, 5);

  function handleCreate() {
    Alert.alert(
      'Create New',
      'What would you like to create?',
      [
        { text: 'Quiz', onPress: () => router.push('/teacher/quizzes/new') },
        { text: 'Assignment', onPress: () => router.push('/teacher/assignments/new') },
        { text: 'Material', onPress: () => router.push('/teacher/materials/new') },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 0) }]}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.tutorRegBtn}
          onPress={() => router.push('/teacher/tutor-registration')}
        >
          <Ionicons name="school-outline" size={18} color={Colors.primary} />
          <Text style={styles.tutorRegText}>Become a Tutor</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>ExamsValley</Text>
        <TouchableOpacity style={styles.notifBtn} onPress={() => router.push('/announcements')}>
          <Ionicons name="notifications-outline" size={22} color={Colors.primary} />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: Platform.OS === 'web' ? 34 : 100 }}>
        <View style={styles.welcomeCard}>
          <View style={{ flex: 1 }}>
            <Text style={styles.welcomeTitle}>Welcome back, {firstName}</Text>
            <Text style={styles.welcomeSubtitle}>
              {quizzesLoading
                ? 'Loading your dashboard...'
                : `${quizzes.length} quiz${quizzes.length !== 1 ? 'zes' : ''} · ${pendingMaterials.length} pending review`}
            </Text>
          </View>
          <TouchableOpacity style={styles.createBtn} onPress={() => router.push('/teacher/quizzes/new')}>
            <Ionicons name="add" size={18} color={Colors.onPrimary} />
            <Text style={styles.createBtnText}>New Quiz</Text>
          </TouchableOpacity>
        </View>

        {/* Stats Row */}
        <View style={styles.statsRow}>
          <View style={[styles.statCard, { backgroundColor: Colors.primary + '12' }]}>
            <Ionicons name="layers-outline" size={20} color={Colors.primary} />
            <Text style={[styles.statNum, { color: Colors.primary }]}>
              {quizzesLoading ? '—' : quizzes.length}
            </Text>
            <Text style={styles.statLbl}>Total Quizzes</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: Colors.secondary + '12' }]}>
            <Ionicons name="checkmark-done-outline" size={20} color={Colors.secondary} />
            <Text style={[styles.statNum, { color: Colors.secondary }]}>
              {quizzesLoading ? '—' : activeQuizzes.length}
            </Text>
            <Text style={styles.statLbl}>Active</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: Colors.accentWarning + '12' }]}>
            <Ionicons name="folder-outline" size={20} color={Colors.accentWarning} />
            <Text style={[styles.statNum, { color: Colors.accentWarning }]}>
              {materialsLoading ? '—' : materials.length}
            </Text>
            <Text style={styles.statLbl}>Materials</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: Colors.tertiary + '12' }]}>
            <Ionicons name="clipboard-outline" size={20} color={Colors.tertiary} />
            <Text style={[styles.statNum, { color: Colors.tertiary }]}>
              {assignmentsLoading ? '—' : assignments.length}
            </Text>
            <Text style={styles.statLbl}>Assignments</Text>
          </View>
        </View>

        {/* Active Quizzes */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>My Quizzes</Text>
        <TouchableOpacity onPress={() => router.push('/teacher/quizzes')}>
            <Text style={styles.viewAll}>MANAGE ALL</Text>
          </TouchableOpacity>
        </View>

        {quizzesLoading ? (
          <ActivityIndicator color={Colors.primary} style={{ marginVertical: 20 }} />
        ) : quizzes.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="layers-outline" size={40} color={Colors.outlineVariant} />
            <Text style={styles.emptyTitle}>No Quizzes Yet</Text>
            <Text style={styles.emptyDesc}>Create your first quiz to get started.</Text>
            <TouchableOpacity style={styles.emptyCreateBtn} onPress={() => router.push('/teacher/quizzes/new')}>
              <Ionicons name="add" size={16} color={Colors.onPrimary} />
              <Text style={styles.emptyCreateBtnText}>Create Quiz</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.classScroll}>
            {recentQuizzes.map((quiz, i) => {
              const colors = CARD_COLORS[i % CARD_COLORS.length];
              return (
                <TouchableOpacity
                  key={quiz.id}
                  style={styles.classCard}
                  activeOpacity={0.85}
                  onPress={() => Alert.alert(quiz.title, quiz.description || 'No description')}
                >
                  <View style={styles.classCardTop}>
                    <View style={[styles.classBadge, { backgroundColor: colors.tag }]}>
                      <Text style={[styles.classBadgeText, { color: colors.tagText }]} numberOfLines={1}>
                        {quiz.isActive ? 'Active' : quiz.isPublished ? 'Published' : 'Draft'}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={styles.moreBtn}
                      onPress={() => Alert.alert('Quiz Options', `Quiz: ${quiz.title}`, [
                        { text: 'View/Edit Quiz', onPress: () => router.push('/teacher/quizzes') },
                        { text: 'Close', style: 'cancel' },
                      ])}
                    >
                      <Ionicons name="ellipsis-vertical" size={16} color={Colors.textSecondary} />
                    </TouchableOpacity>
                  </View>
                  <Text style={styles.classTitle} numberOfLines={2}>{quiz.title}</Text>
                  {quiz.description ? (
                    <Text style={styles.classDesc} numberOfLines={2}>{quiz.description}</Text>
                  ) : null}
                  <View style={styles.classMeta}>
                    <Ionicons name="time-outline" size={12} color={Colors.textSecondary} />
                    <Text style={styles.classMetaText}>
                      {quiz.duration ? `${quiz.duration} min` : 'No time limit'}
                    </Text>
                  </View>
                  {quiz.createdAt && (
                    <Text style={styles.classDate}>Created {formatDate(quiz.createdAt)}</Text>
                  )}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        {/* Assignments */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>My Assignments</Text>
          <TouchableOpacity onPress={() => router.push('/teacher/assignments')}>
            <Text style={styles.viewAll}>VIEW ALL</Text>
          </TouchableOpacity>
        </View>

        {assignmentsLoading ? (
          <ActivityIndicator color={Colors.primary} style={{ marginVertical: 20 }} />
        ) : upcomingAssignments.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="clipboard-outline" size={40} color={Colors.outlineVariant} />
            <Text style={styles.emptyTitle}>No Active Assignments</Text>
            <Text style={styles.emptyDesc}>
              {assignments.length > 0
                ? 'All your assignments are currently inactive.'
                : 'Create your first assignment to get started.'}
            </Text>
            <TouchableOpacity style={styles.emptyCreateBtn} onPress={() => router.push('/teacher/assignments/new')}>
              <Ionicons name="add" size={16} color={Colors.onPrimary} />
              <Text style={styles.emptyCreateBtnText}>Create Assignment</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.gradingCard}>
            {upcomingAssignments.map((assignment, i) => {
              const isOverdue = assignment.dueDate && new Date(assignment.dueDate) < new Date();
              return (
                <TouchableOpacity
                  key={assignment.id || i}
                  style={styles.submissionRow}
                  activeOpacity={0.8}
                  onPress={() => Alert.alert(
                    assignment.title,
                    `${assignment.description || 'No description'}\nTotal marks: ${assignment.totalMarks ?? 100}${assignment.dueDate ? `\nDue: ${new Date(assignment.dueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}` : ''}`
                  )}
                >
                  <View style={[styles.submissionAvatar, {
                    backgroundColor: isOverdue ? Colors.accentError + '20' : Colors.primary + '15',
                  }]}>
                    <Ionicons
                      name={isOverdue ? 'alert-circle-outline' : 'clipboard-outline'}
                      size={20}
                      color={isOverdue ? Colors.accentError : Colors.primary}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.submissionStudent} numberOfLines={1}>{assignment.title}</Text>
                    <Text style={styles.submissionCourse}>
                      {assignment.dueDate
                        ? `Due ${new Date(assignment.dueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}${isOverdue ? ' · Overdue' : ''}`
                        : `${assignment.totalMarks ?? 100} marks · No due date`}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={Colors.outlineVariant} />
                </TouchableOpacity>
              );
            })}
            {assignments.length > 5 && (
              <TouchableOpacity
                style={styles.gradeAllBtn}
                onPress={() => router.push('/teacher/assignments')}
              >
                <Text style={styles.gradeAllBtnText}>View All {assignments.length} Assignments</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Study Materials */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>My Materials</Text>
          {pendingMaterials.length > 0 && (
            <View style={styles.pendingBadge}>
              <Text style={styles.pendingBadgeText}>{pendingMaterials.length} PENDING</Text>
            </View>
          )}
        </View>

        {materialsLoading ? (
          <ActivityIndicator color={Colors.primary} style={{ marginVertical: 20 }} />
        ) : materials.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="folder-open-outline" size={40} color={Colors.outlineVariant} />
            <Text style={styles.emptyTitle}>No Materials Uploaded</Text>
            <Text style={styles.emptyDesc}>Upload study materials for your students.</Text>
            <TouchableOpacity style={styles.emptyCreateBtn} onPress={() => router.push('/teacher/materials/new')}>
              <Ionicons name="cloud-upload-outline" size={16} color={Colors.onPrimary} />
              <Text style={styles.emptyCreateBtnText}>Upload Material</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.gradingCard}>
            {materials.slice(0, 5).map((mat, i) => (
              <TouchableOpacity
                key={mat.id || i}
                style={styles.submissionRow}
                activeOpacity={0.8}
                onPress={() => Alert.alert(mat.title, `Status: ${mat.status || 'unknown'}\nType: ${mat.type || 'unknown'}`)}
              >
                <View style={[styles.submissionAvatar, {
                  backgroundColor: mat.status === 'approved' ? Colors.accentSuccess + '20' : Colors.accentWarning + '20',
                }]}>
                  <Ionicons
                    name={mat.status === 'approved' ? 'checkmark-circle-outline' : 'time-outline'}
                    size={20}
                    color={mat.status === 'approved' ? Colors.accentSuccess : Colors.accentWarning}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.submissionStudent} numberOfLines={1}>{mat.title}</Text>
                  <Text style={styles.submissionCourse}>
                    {mat.type?.toUpperCase() || 'FILE'} · {mat.status === 'approved' ? 'Approved' : mat.status === 'pending' ? 'Pending review' : mat.status}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={Colors.outlineVariant} />
              </TouchableOpacity>
            ))}
            {materials.length > 5 && (
              <TouchableOpacity
                style={styles.gradeAllBtn}
                onPress={() => router.push('/teacher/materials')}
              >
                <Text style={styles.gradeAllBtnText}>View All {materials.length} Materials</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Quick Actions */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
        </View>
        <View style={styles.quickActionsGrid}>
          {[
            { icon: 'add-circle-outline', label: 'New Quiz', color: Colors.primary, action: () => router.push('/teacher/quizzes/new') },
            { icon: 'megaphone-outline', label: 'Announcements', color: Colors.accentWarning, action: () => router.push('/announcements') },
            { icon: 'cloud-upload-outline', label: 'Upload Material', color: Colors.secondary, action: () => router.push('/teacher/materials/new') },
            { icon: 'bar-chart-outline', label: 'Reports', color: Colors.tertiary, action: () => router.push('/teacher/submissions') },
          ].map((item, i) => (
            <TouchableOpacity
              key={i}
              style={styles.quickActionCard}
              onPress={item.action}
              activeOpacity={0.8}
            >
              <View style={[styles.quickActionIcon, { backgroundColor: item.color + '18' }]}>
                <Ionicons name={item.icon as any} size={22} color={item.color} />
              </View>
              <Text style={styles.quickActionLabel}>{item.label}</Text>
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    height: 56,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderSubtle,
  },
  headerTitle: { fontSize: 20, fontFamily: 'Lexend_700Bold', color: Colors.primary },
  tutorRegBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: Colors.primary + '10'
  },
  tutorRegText: {
    fontSize: 12,
    fontFamily: 'Lexend_600SemiBold',
    color: Colors.primary
  },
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
    gap: 12,
  },
  welcomeTitle: { fontSize: 18, fontFamily: 'Lexend_700Bold', color: Colors.textPrimary, marginBottom: 4, flexShrink: 1 },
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
  statsRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 20,
  },
  statCard: {
    flex: 1,
    borderRadius: Colors.radiusMd,
    padding: 10,
    alignItems: 'center',
    gap: 4,
  },
  statNum: { fontSize: 18, fontFamily: 'Lexend_700Bold' },
  statLbl: { fontSize: 10, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary, textAlign: 'center' },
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
  },
  classCardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  classBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: Colors.radiusFull, maxWidth: 120 },
  classBadgeText: { fontSize: 11, fontFamily: 'SourceSans3_600SemiBold' },
  moreBtn: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  classTitle: { fontSize: 14, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary, marginBottom: 4 },
  classDesc: { fontSize: 12, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary, marginBottom: 8, lineHeight: 16 },
  classMeta: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 4 },
  classMetaText: { fontSize: 11, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  classDate: { fontSize: 10, fontFamily: 'SourceSans3_400Regular', color: Colors.outlineVariant },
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
  emptyCard: {
    marginHorizontal: 16,
    marginBottom: 20,
    backgroundColor: Colors.surfaceCard,
    borderRadius: Colors.radiusLg,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    padding: 28,
    alignItems: 'center',
  },
  emptyTitle: { fontSize: 15, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary, marginTop: 12, textAlign: 'center' },
  emptyDesc: { fontSize: 13, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary, marginTop: 6, textAlign: 'center', lineHeight: 18 },
  emptyCreateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 16,
    backgroundColor: Colors.primary,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: Colors.radiusFull,
  },
  emptyCreateBtnText: { fontSize: 13, fontFamily: 'Lexend_600SemiBold', color: Colors.onPrimary },
  quickActionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 12,
    gap: 10,
    marginBottom: 20,
  },
  quickActionCard: {
    width: '47%',
    backgroundColor: Colors.surfaceCard,
    borderRadius: Colors.radiusMd,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  quickActionIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  quickActionLabel: { flex: 1, fontSize: 13, fontFamily: 'SourceSans3_600SemiBold', color: Colors.textPrimary },
});
