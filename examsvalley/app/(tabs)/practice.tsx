import React, { useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  TextInput, ActivityIndicator, Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { Colors } from '@/constants/colors';
import { api, Subject, Quiz } from '@/lib/api';

const SUBJECT_ICONS: Record<string, { icon: string; color: string }> = {
  default: { icon: 'book-outline', color: Colors.primary },
  math: { icon: 'calculator-outline', color: Colors.tertiary },
  biology: { icon: 'leaf-outline', color: Colors.secondary },
  chemistry: { icon: 'flask-outline', color: Colors.accentError },
  physics: { icon: 'planet-outline', color: Colors.tertiary },
  history: { icon: 'earth-outline', color: Colors.primary },
  english: { icon: 'language-outline', color: Colors.accentWarning },
  literature: { icon: 'book-outline', color: Colors.accentWarning },
  computer: { icon: 'code-slash-outline', color: Colors.tertiary },
};

function getSubjectIcon(name: string) {
  const lower = name.toLowerCase();
  for (const [key, val] of Object.entries(SUBJECT_ICONS)) {
    if (lower.includes(key)) return val;
  }
  return SUBJECT_ICONS.default;
}

function getDifficultyColor(d?: string) {
  if (d === 'easy') return Colors.secondary;
  if (d === 'hard') return Colors.accentError;
  return Colors.accentWarning;
}

export default function PracticeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [selectedSubject, setSelectedSubject] = useState<string | null>(null);

  const { data: subjects = [], isLoading: subjectsLoading } = useQuery({
    queryKey: ['subjects'],
    queryFn: () => api.get<Subject[]>('/api/subjects'),
    staleTime: 5 * 60 * 1000,
  });

  const { data: quizzes = [], isLoading: quizzesLoading } = useQuery({
    queryKey: ['quizzes'],
    queryFn: () => api.get<Quiz[]>('/api/quizzes'),
    staleTime: 5 * 60 * 1000,
  });

  const filtered = quizzes.filter(q => {
    const matchSearch = !search ||
      q.title.toLowerCase().includes(search.toLowerCase()) ||
      (q.description || '').toLowerCase().includes(search.toLowerCase());
    const matchSubject = !selectedSubject || q.subjectId === selectedSubject;
    return matchSearch && matchSubject;
  });

  return (
    <View style={[styles.container, {
      paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 0),
    }]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>ExamsValley</Text>
        <TouchableOpacity style={styles.iconBtn} onPress={() => router.push('/announcements')}>
          <Ionicons name="notifications-outline" size={22} color={Colors.primary} />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>
        <View style={styles.hero}>
          <Text style={styles.heroTitle}>Ready to practice?</Text>
          <Text style={styles.heroSubtitle}>Find quizzes to test your knowledge.</Text>
          <View style={styles.searchBar}>
            <Ionicons name="search-outline" size={18} color={Colors.outline} style={{ marginRight: 8 }} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search subjects, topics..."
              placeholderTextColor={Colors.outlineVariant}
              value={search}
              onChangeText={setSearch}
            />
            {search.length > 0 && (
              <TouchableOpacity onPress={() => setSearch('')}>
                <Ionicons name="close-circle" size={18} color={Colors.outline} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Browse by Subject</Text>
        </View>

        {subjectsLoading ? (
          <ActivityIndicator color={Colors.primary} style={{ marginVertical: 12 }} />
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsScroll}>
            <TouchableOpacity
              style={[styles.chip, !selectedSubject && styles.chipActive]}
              onPress={() => setSelectedSubject(null)}
            >
              <Text style={[styles.chipText, !selectedSubject && styles.chipTextActive]}>All</Text>
            </TouchableOpacity>
            {subjects.slice(0, 12).map(s => {
              const { icon, color } = getSubjectIcon(s.subjectName || s.name);
              const isSelected = selectedSubject === s.id;
              return (
                <TouchableOpacity
                  key={s.id}
                  style={[styles.chip, isSelected && styles.chipActive]}
                  onPress={() => setSelectedSubject(isSelected ? null : s.id)}
                >
                  <Ionicons name={icon as any} size={15} color={isSelected ? Colors.onPrimary : color} />
                  <Text style={[styles.chipText, isSelected && styles.chipTextActive]}>
                    {s.subjectName || s.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        <View style={[styles.sectionHeader, { marginTop: 20 }]}>
          <Text style={styles.sectionTitle}>
            {selectedSubject
              ? `${subjects.find(s => s.id === selectedSubject)?.subjectName || 'Subject'} Quizzes`
              : 'Available Quizzes'}
          </Text>
        </View>

        {quizzesLoading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator color={Colors.primary} size="large" />
            <Text style={styles.loadingText}>Loading quizzes...</Text>
          </View>
        ) : (
          <View style={styles.quizList}>
            {filtered.map(quiz => {
              const subj = subjects.find(s => s.id === quiz.subjectId);
              const { icon, color } = getSubjectIcon(subj?.subjectName || subj?.name || '');
              return (
                <TouchableOpacity
                  key={quiz.id}
                  style={styles.quizCard}
                  onPress={() => router.push(`/quiz/${quiz.id}`)}
                  activeOpacity={0.85}
                >
                  <View style={styles.quizCardHeader}>
                    <View style={[styles.quizIconWrap, { backgroundColor: color + '18' }]}>
                      <Ionicons name={icon as any} size={20} color={color} />
                    </View>
                    <View style={[styles.difficultyBadge, { backgroundColor: Colors.primary + '18' }]}>
                      <Text style={[styles.difficultyText, { color: Colors.primary }]}>
                        {quiz.isPublished ? 'Published' : 'Draft'}
                      </Text>
                    </View>
                  </View>
                  {subj && (
                    <Text style={styles.quizSubject}>{subj.subjectName || subj.name}</Text>
                  )}
                  <Text style={styles.quizTitle}>{quiz.title}</Text>
                  {quiz.description ? (
                    <Text style={styles.quizDesc} numberOfLines={2}>{quiz.description}</Text>
                  ) : null}
                  <View style={styles.quizMeta}>
                    {quiz.questionCount != null ? (
                      <View style={styles.metaItem}>
                        <Ionicons name="help-circle-outline" size={13} color={Colors.textSecondary} />
                        <Text style={styles.metaText}>{quiz.questionCount} questions</Text>
                      </View>
                    ) : null}
                    {quiz.timeLimit ? (
                      <View style={styles.metaItem}>
                        <Ionicons name="time-outline" size={13} color={Colors.textSecondary} />
                        <Text style={styles.metaText}>{quiz.timeLimit} Min</Text>
                      </View>
                    ) : null}
                    <View style={styles.startBtn}>
                      <Text style={styles.startBtnText}>Start</Text>
                      <Ionicons name="arrow-forward" size={14} color={Colors.onPrimary} />
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
            {filtered.length === 0 && !quizzesLoading && (
              <View style={styles.empty}>
                <Ionicons name="school-outline" size={40} color={Colors.outlineVariant} />
                <Text style={styles.emptyText}>No quizzes available yet</Text>
                <Text style={styles.emptySubtext}>Check back later or try MCQ practice below</Text>
                <TouchableOpacity
                  style={styles.mcqBtn}
                  onPress={() => router.push('/quiz/mcq')}
                >
                  <Ionicons name="flash-outline" size={16} color={Colors.onPrimary} />
                  <Text style={styles.mcqBtnText}>Try MCQ Practice</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}

        <View style={[styles.sectionHeader, { marginTop: 8 }]}>
          <Text style={styles.sectionTitle}>MCQ Practice</Text>
        </View>
        <TouchableOpacity
          style={styles.mcqBanner}
          onPress={() => router.push('/quiz/mcq')}
          activeOpacity={0.88}
        >
          <View style={styles.mcqBannerContent}>
            <View style={styles.mcqBannerBadge}>
              <Ionicons name="flash" size={12} color={Colors.tertiary} />
              <Text style={styles.mcqBannerBadgeText}>ADAPTIVE</Text>
            </View>
            <Text style={styles.mcqBannerTitle}>MCQ Question Bank</Text>
            <Text style={styles.mcqBannerDesc}>Practice from thousands of real exam questions.</Text>
          </View>
          <Ionicons name="arrow-forward-circle" size={40} color={Colors.tertiary + '60'} />
        </TouchableOpacity>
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
  hero: { paddingHorizontal: 16, paddingTop: 20, paddingBottom: 8 },
  heroTitle: { fontSize: 28, fontFamily: 'Lexend_700Bold', color: Colors.onSurface, marginBottom: 4 },
  heroSubtitle: { fontSize: 15, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary, marginBottom: 16 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceCard,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 48,
  },
  searchInput: { flex: 1, fontSize: 15, fontFamily: 'SourceSans3_400Regular', color: Colors.onSurface },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginTop: 20,
    marginBottom: 12,
  },
  sectionTitle: { fontSize: 17, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary },
  chipsScroll: { paddingHorizontal: 16, gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    backgroundColor: Colors.surfaceCard,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    borderRadius: Colors.radiusFull,
  },
  chipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { fontSize: 13, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurface },
  chipTextActive: { color: Colors.onPrimary },
  loadingWrap: { alignItems: 'center', paddingVertical: 40, gap: 12 },
  loadingText: { fontSize: 14, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  quizList: { paddingHorizontal: 16, gap: 12 },
  quizCard: {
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
  quizCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  quizIconWrap: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  difficultyBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: Colors.radiusFull },
  difficultyText: { fontSize: 11, fontFamily: 'SourceSans3_600SemiBold', letterSpacing: 0.3 },
  quizSubject: {
    fontSize: 12, fontFamily: 'SourceSans3_600SemiBold', color: Colors.textSecondary,
    letterSpacing: 0.3, textTransform: 'uppercase', marginBottom: 4,
  },
  quizTitle: { fontSize: 17, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary, marginBottom: 6 },
  quizDesc: {
    fontSize: 13, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary,
    lineHeight: 19, marginBottom: 12,
  },
  quizMeta: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    borderTopWidth: 1, borderTopColor: Colors.borderSubtle, paddingTop: 12,
  },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 12, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  startBtn: {
    marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: Colors.primary, paddingHorizontal: 14, paddingVertical: 7,
    borderRadius: Colors.radiusFull,
  },
  startBtnText: { fontSize: 13, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onPrimary },
  empty: { alignItems: 'center', paddingVertical: 40, gap: 8 },
  emptyText: { fontSize: 16, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary },
  emptySubtext: { fontSize: 14, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  mcqBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: Colors.tertiary, paddingHorizontal: 20, paddingVertical: 10,
    borderRadius: Colors.radiusFull, marginTop: 8,
  },
  mcqBtnText: { fontSize: 14, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onPrimary },
  mcqBanner: {
    marginHorizontal: 16, marginBottom: 20, borderRadius: Colors.radiusLg,
    backgroundColor: Colors.tertiary + '12', borderWidth: 1, borderColor: Colors.tertiary + '30',
    padding: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  mcqBannerContent: { flex: 1 },
  mcqBannerBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start',
    backgroundColor: Colors.tertiary + '20', paddingHorizontal: 10, paddingVertical: 4,
    borderRadius: Colors.radiusFull, marginBottom: 8,
  },
  mcqBannerBadgeText: { fontSize: 10, fontFamily: 'SourceSans3_600SemiBold', color: Colors.tertiary, letterSpacing: 1 },
  mcqBannerTitle: { fontSize: 18, fontFamily: 'Lexend_700Bold', color: Colors.textPrimary, marginBottom: 4 },
  mcqBannerDesc: { fontSize: 13, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
});
