import React, { useEffect, useMemo, useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  ActivityIndicator, Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { Colors } from '@/constants/colors';
import { CurriculumSubject, curriculumApi, studentRegistrationApi } from '@/lib/api';
import { resolveRegisteredSubject } from '@/lib/student-personalization';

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

export default function PracticeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [selectedSubject, setSelectedSubject] = useState<string | null>(null);

  const { data: registration } = useQuery({
    queryKey: ['student-registration'],
    queryFn: studentRegistrationApi.get,
    staleTime: 60 * 1000,
  });

  const { data: subjects = [], isLoading: subjectsLoading } = useQuery<CurriculumSubject[]>({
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
    if (!selectedSubject && registeredSubject) {
      setSelectedSubject(registeredSubject.id);
    }
  }, [registeredSubject, selectedSubject]);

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
          <Text style={styles.heroSubtitle}>Choose a practice mode below.</Text>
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
            {orderedSubjects.slice(0, 12).map(s => {
              const { icon, color } = getSubjectIcon(s.subjectName);
              const isSelected = selectedSubject === s.id;
              return (
                <TouchableOpacity
                  key={s.id}
                  style={[styles.chip, isSelected && styles.chipActive]}
                  onPress={() => setSelectedSubject(isSelected ? null : s.id)}
                >
                  <Ionicons name={icon as any} size={15} color={isSelected ? Colors.onPrimary : color} />
                  <Text style={[styles.chipText, isSelected && styles.chipTextActive]}>
                    {s.subjectName}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        <View style={[styles.sectionHeader, { marginTop: 20 }]}>
          <Text style={styles.sectionTitle}>MCQ Practice Options</Text>
        </View>
        <TouchableOpacity
          style={styles.mcqBanner}
          onPress={() => router.push({
            pathname: '/quiz/mcq',
            params: selectedSubject ? { subjectId: selectedSubject } : undefined,
          })}
          activeOpacity={0.88}
        >
          <View style={styles.mcqBannerContent}>
            <View style={styles.mcqBannerBadge}>
              <Ionicons name="flash" size={12} color={Colors.tertiary} />
              <Text style={styles.mcqBannerBadgeText}>FINAL CHECK</Text>
            </View>
            <Text style={styles.mcqBannerTitle}>Question Bank MCQs</Text>
            <Text style={styles.mcqBannerDesc}>Answer the full set first, then check everything at the end.</Text>
          </View>
          <Ionicons name="arrow-forward-circle" size={40} color={Colors.tertiary + '60'} />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.mcqBanner, { marginTop: 12, borderColor: Colors.secondary + '40' }]}
          onPress={() => router.push({
            pathname: '/quiz/past-papers',
            params: selectedSubject ? { subjectId: selectedSubject } : undefined,
          })}
          activeOpacity={0.88}
        >
          <View style={styles.mcqBannerContent}>
            <View style={[styles.mcqBannerBadge, { backgroundColor: Colors.secondary + '18' }]}>
              <Ionicons name="book" size={12} color={Colors.secondary} />
              <Text style={[styles.mcqBannerBadgeText, { color: Colors.secondary }]}>LIVE CHECK</Text>
            </View>
            <Text style={styles.mcqBannerTitle}>Past Paper MCQs</Text>
            <Text style={styles.mcqBannerDesc}>Browse past papers and see each answer instantly.</Text>
          </View>
          <Ionicons name="arrow-forward-circle" size={40} color={Colors.secondary + '60'} />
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
