import React, { useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  TextInput, FlatList, Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/colors';

const SUBJECTS = [
  { id: '1', name: 'Mathematics', icon: 'calculator-outline', color: Colors.tertiary },
  { id: '2', name: 'Biology', icon: 'leaf-outline', color: Colors.secondary },
  { id: '3', name: 'Literature', icon: 'book-outline', color: Colors.accentWarning },
  { id: '4', name: 'History', icon: 'earth-outline', color: Colors.primary },
  { id: '5', name: 'Physics', icon: 'planet-outline', color: Colors.tertiaryContainer },
  { id: '6', name: 'Chemistry', icon: 'flask-outline', color: Colors.accentError },
];

const QUIZZES = [
  {
    id: '1',
    subject: 'Chemistry 201',
    title: 'Organic Synthesis & Reactions',
    description: 'Nucleophilic substitution, elimination reactions, and multi-step synthesis.',
    difficulty: 'Advanced',
    difficultyColor: Colors.accentError,
    time: '45 Min',
    questions: 30,
    icon: 'flask-outline',
    iconColor: Colors.accentError,
  },
  {
    id: '2',
    subject: 'Physics 102',
    title: 'Kinematics Basics',
    description: 'Velocity, acceleration, and equations of motion in one dimension.',
    difficulty: 'Beginner',
    difficultyColor: Colors.secondary,
    time: '15 Min',
    questions: 10,
    icon: 'planet-outline',
    iconColor: Colors.tertiary,
  },
  {
    id: '3',
    subject: 'Mathematics',
    title: 'Advanced Calculus',
    description: 'Derivatives, integrals, and limit theorems.',
    difficulty: 'Intermediate',
    difficultyColor: Colors.accentWarning,
    time: '30 Min',
    questions: 20,
    icon: 'calculator-outline',
    iconColor: Colors.tertiary,
  },
  {
    id: '4',
    subject: 'Biology 101',
    title: 'Cell Structure & Function',
    description: 'Organelles, membrane transport, and cellular respiration.',
    difficulty: 'Beginner',
    difficultyColor: Colors.secondary,
    time: '20 Min',
    questions: 15,
    icon: 'leaf-outline',
    iconColor: Colors.secondary,
  },
  {
    id: '5',
    subject: 'History',
    title: 'World War II Events',
    description: 'Major battles, turning points, and political outcomes of WWII.',
    difficulty: 'Intermediate',
    difficultyColor: Colors.accentWarning,
    time: '25 Min',
    questions: 18,
    icon: 'earth-outline',
    iconColor: Colors.primary,
  },
];

export default function PracticeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [selectedSubject, setSelectedSubject] = useState<string | null>(null);

  const filtered = QUIZZES.filter(q => {
    const matchSearch = !search || q.title.toLowerCase().includes(search.toLowerCase()) ||
      q.subject.toLowerCase().includes(search.toLowerCase());
    const matchSubject = !selectedSubject || q.subject.toLowerCase().includes(selectedSubject.toLowerCase());
    return matchSearch && matchSubject;
  });

  return (
    <View style={[styles.container, {
      paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 0),
    }]}>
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
          <Text style={styles.heroTitle}>Ready to practice?</Text>
          <Text style={styles.heroSubtitle}>Find quizzes to test your knowledge.</Text>

          {/* Search */}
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

        {/* Subject Chips */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Browse by Subject</Text>
          <TouchableOpacity>
            <Text style={styles.seeAll}>VIEW ALL</Text>
          </TouchableOpacity>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsScroll}>
          <TouchableOpacity
            style={[styles.chip, !selectedSubject && styles.chipActive]}
            onPress={() => setSelectedSubject(null)}
          >
            <Text style={[styles.chipText, !selectedSubject && styles.chipTextActive]}>All</Text>
          </TouchableOpacity>
          {SUBJECTS.map(s => (
            <TouchableOpacity
              key={s.id}
              style={[styles.chip, selectedSubject === s.name && styles.chipActive]}
              onPress={() => setSelectedSubject(selectedSubject === s.name ? null : s.name)}
            >
              <Ionicons name={s.icon as any} size={15} color={selectedSubject === s.name ? Colors.onPrimary : s.color} />
              <Text style={[styles.chipText, selectedSubject === s.name && styles.chipTextActive]}>{s.name}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Quizzes */}
        <View style={[styles.sectionHeader, { marginTop: 20 }]}>
          <Text style={styles.sectionTitle}>Recommended for You</Text>
        </View>
        <View style={styles.quizList}>
          {filtered.map(quiz => (
            <TouchableOpacity
              key={quiz.id}
              style={styles.quizCard}
              onPress={() => router.push(`/quiz/${quiz.id}`)}
              activeOpacity={0.85}
            >
              <View style={styles.quizCardHeader}>
                <View style={[styles.quizIconWrap, { backgroundColor: quiz.iconColor + '18' }]}>
                  <Ionicons name={quiz.icon as any} size={20} color={quiz.iconColor} />
                </View>
                <View style={[styles.difficultyBadge, { backgroundColor: quiz.difficultyColor + '18' }]}>
                  <Text style={[styles.difficultyText, { color: quiz.difficultyColor }]}>{quiz.difficulty}</Text>
                </View>
              </View>
              <Text style={styles.quizSubject}>{quiz.subject}</Text>
              <Text style={styles.quizTitle}>{quiz.title}</Text>
              <Text style={styles.quizDesc} numberOfLines={2}>{quiz.description}</Text>
              <View style={styles.quizMeta}>
                <View style={styles.metaItem}>
                  <Ionicons name="time-outline" size={13} color={Colors.textSecondary} />
                  <Text style={styles.metaText}>{quiz.time}</Text>
                </View>
                <View style={styles.metaItem}>
                  <Ionicons name="list-outline" size={13} color={Colors.textSecondary} />
                  <Text style={styles.metaText}>{quiz.questions} Qs</Text>
                </View>
                <View style={styles.startBtn}>
                  <Text style={styles.startBtnText}>Start</Text>
                  <Ionicons name="arrow-forward" size={14} color={Colors.onPrimary} />
                </View>
              </View>
            </TouchableOpacity>
          ))}
          {filtered.length === 0 && (
            <View style={styles.empty}>
              <Ionicons name="search-outline" size={40} color={Colors.outlineVariant} />
              <Text style={styles.emptyText}>No quizzes found</Text>
              <Text style={styles.emptySubtext}>Try a different search or subject</Text>
            </View>
          )}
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
    paddingVertical: 12,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderSubtle,
  },
  headerTitle: {
    fontSize: 20,
    fontFamily: 'Lexend_700Bold',
    color: Colors.primary,
  },
  iconBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hero: { paddingHorizontal: 16, paddingTop: 20, paddingBottom: 8 },
  heroTitle: {
    fontSize: 28,
    fontFamily: 'Lexend_700Bold',
    color: Colors.onSurface,
    marginBottom: 4,
  },
  heroSubtitle: {
    fontSize: 15,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.textSecondary,
    marginBottom: 16,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceCard,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 48,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.onSurface,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginTop: 20,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 17,
    fontFamily: 'Lexend_600SemiBold',
    color: Colors.textPrimary,
  },
  seeAll: {
    fontSize: 12,
    fontFamily: 'SourceSans3_600SemiBold',
    color: Colors.primary,
    letterSpacing: 0.5,
  },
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
  chipText: {
    fontSize: 13,
    fontFamily: 'SourceSans3_600SemiBold',
    color: Colors.onSurface,
  },
  chipTextActive: { color: Colors.onPrimary },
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
  quizCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  quizIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  difficultyBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Colors.radiusFull,
  },
  difficultyText: {
    fontSize: 11,
    fontFamily: 'SourceSans3_600SemiBold',
    letterSpacing: 0.3,
  },
  quizSubject: {
    fontSize: 12,
    fontFamily: 'SourceSans3_600SemiBold',
    color: Colors.textSecondary,
    letterSpacing: 0.3,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  quizTitle: {
    fontSize: 17,
    fontFamily: 'Lexend_600SemiBold',
    color: Colors.textPrimary,
    marginBottom: 6,
  },
  quizDesc: {
    fontSize: 13,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.textSecondary,
    lineHeight: 19,
    marginBottom: 12,
  },
  quizMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.borderSubtle,
    paddingTop: 12,
  },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: {
    fontSize: 12,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.textSecondary,
  },
  startBtn: {
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Colors.radiusFull,
  },
  startBtnText: {
    fontSize: 13,
    fontFamily: 'SourceSans3_600SemiBold',
    color: Colors.onPrimary,
  },
  empty: { alignItems: 'center', paddingVertical: 40, gap: 8 },
  emptyText: {
    fontSize: 16,
    fontFamily: 'Lexend_600SemiBold',
    color: Colors.textPrimary,
  },
  emptySubtext: {
    fontSize: 14,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.textSecondary,
  },
});
