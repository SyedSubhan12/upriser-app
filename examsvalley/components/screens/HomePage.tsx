import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Animated,
  useColorScheme,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { Colors } from '@/constants/colors';
import { curriculumApi, CurriculumBoard, CurriculumSubject, studentRegistrationApi } from '@/lib/api';
import { getRegisteredSubjectNames, resolveRegisteredSubject, resolveRegisteredSubjects } from '@/lib/student-personalization';
import type { ComponentProps } from 'react';

type IoniconsName = ComponentProps<typeof Ionicons>['name'];

const USE_NATIVE_DRIVER = Platform.OS !== 'web';

const BOARD_COLORS: Record<string, string> = {
  caie: Colors.primary,
  pearson: Colors.secondary,
  ib: Colors.tertiary,
  aqa: Colors.accentWarning,
  ocr: Colors.accentError,
  edexcel: Colors.secondary,
};

const BOARD_ICONS: Record<string, IoniconsName> = {
  caie: 'library-outline',
  pearson: 'school-outline',
  edexcel: 'school-outline',
  ib: 'globe-outline',
  aqa: 'ribbon-outline',
  ocr: 'ribbon-outline',
};

function getBoardColor(key: string): string {
  const lower = (key || '').toLowerCase();
  for (const k of Object.keys(BOARD_COLORS)) {
    if (lower.includes(k)) return BOARD_COLORS[k];
  }
  return Colors.primary;
}

function getBoardIcon(key: string): IoniconsName {
  const lower = (key || '').toLowerCase();
  for (const k of Object.keys(BOARD_ICONS)) {
    if (lower.includes(k)) return BOARD_ICONS[k];
  }
  return 'library-outline';
}

const SUBJECT_TINTS: { match: string[]; color: string; icon: IoniconsName }[] = [
  { match: ['accounting', 'accounts', 'business'], color: '#DCE8FF', icon: 'calculator-outline' },
  { match: ['agriculture', 'biology', 'environment'], color: '#DFF6E4', icon: 'leaf-outline' },
  { match: ['art', 'design', 'media'], color: '#F0E5FF', icon: 'color-palette-outline' },
  { match: ['arabic', 'urdu', 'english', 'language', 'literature'], color: '#FFF1D6', icon: 'text-outline' },
];

function hexToRgba(hex: string, alpha: number): string {
  const normalized = hex.replace('#', '');
  const expanded = normalized.length === 3
    ? normalized.split('').map(char => char + char).join('')
    : normalized;

  const r = parseInt(expanded.slice(0, 2), 16);
  const g = parseInt(expanded.slice(2, 4), 16);
  const b = parseInt(expanded.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function getSubjectTheme(subject?: CurriculumSubject | null): { tint: string; accent: string; icon: IoniconsName } {
  const name = (subject?.subjectName || '').toLowerCase();
  const matchedTheme = SUBJECT_TINTS.find(theme => theme.match.some(keyword => name.includes(keyword)));

  if (matchedTheme) {
    return {
      tint: matchedTheme.color,
      accent: Colors.primary,
      icon: matchedTheme.icon,
    };
  }

  return {
    tint: '#E8F0FF',
    accent: Colors.primary,
    icon: subject?.icon === 'leaf' ? 'leaf-outline' : 'book-outline',
  };
}

const MARQUEE_TEXT = 'Past Papers  •  Study Notes  •  Timetables  •  Syllabus  •  ';

const FEATURES: { icon: IoniconsName; title: string; desc: string; color: string }[] = [
  { icon: 'document-text-outline', title: 'Past Papers', desc: 'Thousands of real exam papers sorted by board, year & session.', color: Colors.primary },
  { icon: 'book-outline', title: 'Study Notes', desc: 'Concise, curriculum-aligned notes for every subject.', color: Colors.secondary },
  { icon: 'calendar-outline', title: 'Timetables', desc: 'Official exam timetables always up to date.', color: Colors.tertiary },
  { icon: 'list-outline', title: 'Syllabus Guide', desc: 'Full syllabus breakdowns so you never miss a topic.', color: Colors.accentWarning },
];

function SkeletonBox({ width, height, radius = 8, style }: { width: number | string; height: number; radius?: number; style?: object }) {
  const opacity = useRef(new Animated.Value(0.4)).current;
  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: USE_NATIVE_DRIVER }),
        Animated.timing(opacity, { toValue: 0.4, duration: 700, useNativeDriver: USE_NATIVE_DRIVER }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [opacity]);
  return (
    <Animated.View style={[{ width, height, borderRadius: radius, backgroundColor: Colors.outlineVariant + '60', opacity }, style]} />
  );
}

function BoardSkeleton() {
  return (
    <View style={skeletonStyles.boardCard}>
      <SkeletonBox width={48} height={48} radius={14} style={{ marginBottom: 12 }} />
      <SkeletonBox width="60%" height={18} radius={6} style={{ marginBottom: 8 }} />
      <SkeletonBox width="90%" height={12} radius={4} style={{ marginBottom: 4 }} />
      <SkeletonBox width="70%" height={12} radius={4} style={{ marginBottom: 16 }} />
      <SkeletonBox width="100%" height={32} radius={999} />
    </View>
  );
}

const skeletonStyles = StyleSheet.create({
  boardCard: {
    width: '47%',
    backgroundColor: Colors.surfaceCard,
    borderRadius: Colors.radiusLg,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
});

function MarqueeText({ dark }: { dark: boolean }) {
  const translateX = useRef(new Animated.Value(0)).current;
  const fullText = MARQUEE_TEXT.repeat(4);
  const charWidth = 9.5;
  const singleWidth = MARQUEE_TEXT.length * charWidth;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.timing(translateX, {
        toValue: -singleWidth,
        duration: 18000,
        useNativeDriver: USE_NATIVE_DRIVER,
      })
    );
    anim.start();
    return () => anim.stop();
  }, [translateX, singleWidth]);

  if (dark) return null;

  return (
    <View style={marqueeStyles.container}>
      <Animated.View style={[marqueeStyles.track, { transform: [{ translateX }] }]}>
        <Text style={marqueeStyles.text}>{fullText}</Text>
      </Animated.View>
    </View>
  );
}

const marqueeStyles = StyleSheet.create({
  container: { overflow: 'hidden', height: 32, justifyContent: 'center', marginBottom: 20 },
  track: { flexDirection: 'row', alignItems: 'center' },
  text: { fontSize: 13, fontFamily: 'SourceSans3_600SemiBold', color: Colors.primary + 'AA', letterSpacing: 0.3 },
});

export default function HomePage() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const colorScheme = useColorScheme();
  const dark = colorScheme === 'dark';

  const heroOpacity = useRef(new Animated.Value(0)).current;
  const heroTranslateY = useRef(new Animated.Value(18)).current;
  const blob1Scale = useRef(new Animated.Value(1)).current;
  const blob2Scale = useRef(new Animated.Value(1)).current;
  const shortcutFade = useRef(new Animated.Value(1)).current;
  const shortcutShift = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(heroOpacity, { toValue: 1, duration: 700, useNativeDriver: USE_NATIVE_DRIVER }),
      Animated.timing(heroTranslateY, { toValue: 0, duration: 700, useNativeDriver: USE_NATIVE_DRIVER }),
    ]).start();

    const blobAnim = Animated.loop(
      Animated.sequence([
        Animated.timing(blob1Scale, { toValue: 1.18, duration: 3200, useNativeDriver: USE_NATIVE_DRIVER }),
        Animated.timing(blob1Scale, { toValue: 1, duration: 3200, useNativeDriver: USE_NATIVE_DRIVER }),
      ])
    );
    const blobAnim2 = Animated.loop(
      Animated.sequence([
        Animated.timing(blob2Scale, { toValue: 1.12, duration: 2800, useNativeDriver: USE_NATIVE_DRIVER }),
        Animated.timing(blob2Scale, { toValue: 0.92, duration: 2800, useNativeDriver: USE_NATIVE_DRIVER }),
      ])
    );
    blobAnim.start();
    blobAnim2.start();
    return () => { blobAnim.stop(); blobAnim2.stop(); };
  }, [heroOpacity, heroTranslateY, blob1Scale, blob2Scale]);

  const { data: boards = [], isLoading: boardsLoading, isError: boardsError, refetch: refetchBoards } = useQuery<CurriculumBoard[]>({
    queryKey: ['curriculum-boards'],
    queryFn: curriculumApi.getBoards,
    staleTime: 10 * 60 * 1000,
  });

  const { data: registration } = useQuery({
    queryKey: ['student-registration'],
    queryFn: studentRegistrationApi.get,
    staleTime: 60 * 1000,
  });

  const { data: allSubjects = [] } = useQuery<CurriculumSubject[]>({
    queryKey: ['curriculum-subjects-all'],
    queryFn: curriculumApi.getAllSubjects,
    staleTime: 10 * 60 * 1000,
  });

  const registeredSubject = resolveRegisteredSubject(registration, allSubjects);
  const registeredSubjects = getRegisteredSubjectNames(registration);
  const registeredSubjectMatches = resolveRegisteredSubjects(registration, allSubjects);
  const [activeShortcutSubjectId, setActiveShortcutSubjectId] = useState<string | null>(null);

  useEffect(() => {
    if (!registeredSubjectMatches.length) {
      setActiveShortcutSubjectId(null);
      return;
    }

    setActiveShortcutSubjectId(currentId => {
      if (currentId && registeredSubjectMatches.some(subject => subject.id === currentId)) {
        return currentId;
      }
      return registeredSubject?.id || registeredSubjectMatches[0].id;
    });
  }, [registeredSubject?.id, registeredSubjectMatches]);

  const activeShortcutSubject = registeredSubjectMatches.find(subject => subject.id === activeShortcutSubjectId)
    || registeredSubject
    || registeredSubjectMatches[0]
    || null;
  const registeredSubjectName = activeShortcutSubject?.subjectName || registeredSubjects[0] || '';
  const activeShortcutTheme = getSubjectTheme(activeShortcutSubject);
  const savedSubjectCountLabel = `${registeredSubjectMatches.length || 1} saved ${(registeredSubjectMatches.length || 1) === 1 ? 'subject' : 'subjects'}`;

  const bg = dark ? '#0F1117' : Colors.surfaceBackground;
  const surfaceCard = dark ? '#1C1F2E' : Colors.surfaceCard;
  const textPrimary = dark ? '#F1F5F9' : Colors.textPrimary;
  const textSecondary = dark ? '#94A3B8' : Colors.textSecondary;
  const borderColor = dark ? '#2D3148' : Colors.borderSubtle;
  const heroBg = dark ? '#0A0E1A' : Colors.primary;
  const shortcutHint = registeredSubjects.length > 1
    ? 'Switch subjects below and continue with the right materials instantly.'
    : 'Everything for this subject is grouped here so you can resume faster.';
  const shortcutActions = [
    {
      key: 'resources',
      icon: 'folder-open-outline' as IoniconsName,
      title: 'Resources',
      description: 'Notes, syllabus and files',
      backgroundColor: dark ? '#141C2F' : '#F8FBFF',
      iconColor: Colors.primary,
      accentColor: Colors.primary,
      route: activeShortcutSubject
        ? {
          pathname: '/curriculum/subject/[subjectId]',
          params: {
            subjectId: activeShortcutSubject.id,
            subjectName: activeShortcutSubject.subjectName,
          },
        }
        : '/curriculum',
    },
    {
      key: 'mcqs',
      icon: 'document-text-outline' as IoniconsName,
      title: 'Past-paper MCQs',
      description: 'Practice exam-style questions',
      backgroundColor: dark ? '#13241F' : '#F3FBF7',
      iconColor: Colors.secondary,
      accentColor: Colors.secondary,
      route: activeShortcutSubject
        ? { pathname: '/quiz/past-papers', params: { subjectId: activeShortcutSubject.id } }
        : '/quiz/past-papers',
    },
  ] as const;

  useEffect(() => {
    if (!activeShortcutSubject?.id) return;

    shortcutFade.setValue(0.72);
    shortcutShift.setValue(8);
    Animated.parallel([
      Animated.timing(shortcutFade, { toValue: 1, duration: 220, useNativeDriver: USE_NATIVE_DRIVER }),
      Animated.timing(shortcutShift, { toValue: 0, duration: 220, useNativeDriver: USE_NATIVE_DRIVER }),
    ]).start();
  }, [activeShortcutSubject?.id, shortcutFade, shortcutShift]);

  const activeSubjectSurface = dark
    ? hexToRgba(activeShortcutTheme.accent, 0.16)
    : activeShortcutTheme.tint;
  const activeSubjectBorder = dark
    ? hexToRgba(activeShortcutTheme.accent, 0.36)
    : hexToRgba(activeShortcutTheme.accent, 0.12);

  return (
    <View style={[styles.container, { backgroundColor: bg, paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 0) }]}>
      {/* ── APP HEADER / LOGO BAR ── */}
      <View style={[styles.logoBar, { backgroundColor: dark ? '#0F1117' : Colors.surface, borderBottomColor: dark ? '#1C1F2E' : Colors.borderSubtle }]}>
        <View style={styles.logoRow}>
          <View style={styles.logoIconWrap}>
            <Text style={styles.logoIconText}>E</Text>
          </View>
          <View>
            <Text style={[styles.logoTitle, { color: Colors.primary }]}>ExamsValley</Text>
            <Text style={[styles.logoTagline, { color: textSecondary }]}>Your path to exam success</Text>
          </View>
        </View>
        <TouchableOpacity style={styles.notifBtn} onPress={() => router.push('/announcements')}>
          <Ionicons name="notifications-outline" size={22} color={Colors.primary} />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: Platform.OS === 'web' ? 40 : 110 }}
      >
        {/* ── HERO SECTION with radial glow band ── */}
        <View style={[styles.heroSection, { backgroundColor: heroBg }]}>
          {/* Radial glow blobs */}
          <View style={styles.radialBand} />
          <Animated.View style={[styles.blob1, { transform: [{ scale: blob1Scale }] }, dark ? styles.blob1Dark : styles.blob1Light]} />
          <Animated.View style={[styles.blob2, { transform: [{ scale: blob2Scale }] }, dark ? styles.blob2Dark : styles.blob2Light]} />
          <View style={styles.blob3} />

          <Animated.View style={[styles.heroContent, { opacity: heroOpacity, transform: [{ translateY: heroTranslateY }] }]}>
            <View style={styles.heroBadge}>
              <Ionicons name="sparkles" size={12} color={dark ? Colors.primary : Colors.onPrimary} />
              <Text style={[styles.heroBadgeText, { color: dark ? Colors.primary : Colors.onPrimary }]}>
                Your Complete Study Companion
              </Text>
            </View>

            <Text style={[styles.heroHeadline, { color: dark ? '#F1F5F9' : Colors.onPrimary }]}>
              Ace Every Exam{'\n'}with Confidence
            </Text>
            <Text style={[styles.heroSubheading, { color: dark ? '#94A3B8' : 'rgba(255,255,255,0.82)' }]}>
              Past papers, study notes, timetables & syllabuses — all in one place.
            </Text>

            <View style={styles.ctaRow}>
              <TouchableOpacity
                style={[styles.ctaPrimary, { backgroundColor: dark ? Colors.primary : Colors.onPrimary }]}
                onPress={() => router.push('/curriculum')}
                activeOpacity={0.85}
              >
                <Ionicons name="compass-outline" size={16} color={dark ? Colors.onPrimary : Colors.primary} />
                <Text style={[styles.ctaPrimaryText, { color: dark ? Colors.onPrimary : Colors.primary }]}>
                  Explore Curricula
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.ctaSecondary, { borderColor: dark ? Colors.primary + '60' : 'rgba(255,255,255,0.45)' }]}
                onPress={() => router.push('/curriculum')}
                activeOpacity={0.85}
              >
                <Ionicons name="search-outline" size={16} color={dark ? Colors.primary : Colors.onPrimary} />
                <Text style={[styles.ctaSecondaryText, { color: dark ? Colors.primary : Colors.onPrimary }]}>
                  Search Subjects
                </Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        </View>

        {/* ── MARQUEE (light mode only) ── */}
        <MarqueeText dark={dark} />

        {!!registeredSubjectName && (
          <View style={[styles.studyShortcut, { backgroundColor: surfaceCard, borderColor }]}>
            <Animated.View
              style={[
                styles.studyShortcutHero,
                {
                  backgroundColor: activeSubjectSurface,
                  borderColor: activeSubjectBorder,
                  opacity: shortcutFade,
                  transform: [{ translateY: shortcutShift }],
                },
              ]}
            >
              <View style={styles.studyShortcutHeroTop}>
                <View style={[styles.studyShortcutHeroIcon, { backgroundColor: dark ? hexToRgba(activeShortcutTheme.accent, 0.18) : '#FFFFFFA8' }]}>
                  <Ionicons name={activeShortcutTheme.icon} size={28} color={activeShortcutTheme.accent} />
                </View>
                <View style={styles.studyShortcutHeroMeta}>
                  <Text style={[styles.studyShortcutLabel, { color: textSecondary }]}>Active subject</Text>
                  <Text style={[styles.studyShortcutHeroCount, { color: textPrimary }]}>{savedSubjectCountLabel}</Text>
                </View>
              </View>
              <Text style={[styles.studyShortcutHeroTitle, { color: textPrimary }]} numberOfLines={2}>
                {registeredSubjectName}
              </Text>
              <Text style={[styles.studyShortcutHeroSubtitle, { color: textSecondary }]}>
                {shortcutHint}
              </Text>
            </Animated.View>
            {registeredSubjectMatches.length > 0 && (
              <View style={styles.studyShortcutSubjectsWrap}>
                <Text style={[styles.studyShortcutSectionLabel, { color: textSecondary }]}>Switch subject</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  snapToInterval={114}
                  decelerationRate="fast"
                  contentContainerStyle={styles.studyShortcutSubjects}
                >
                  {registeredSubjectMatches.map(subject => {
                    const isActive = subject.id === activeShortcutSubject?.id;
                    const subjectTheme = getSubjectTheme(subject);

                    return (
                  <TouchableOpacity
                    key={subject.id}
                    style={[
                      styles.studyShortcutSubjectCard,
                      {
                        backgroundColor: isActive
                          ? (dark ? hexToRgba(subjectTheme.accent, 0.18) : subjectTheme.tint)
                          : dark ? '#151B2C' : '#F8FAFC',
                        borderColor: isActive
                          ? subjectTheme.accent
                          : borderColor,
                        shadowOpacity: isActive ? 0.12 : 0.04,
                        shadowRadius: isActive ? 12 : 5,
                        elevation: isActive ? 4 : 1,
                        transform: [{ scale: isActive ? 1.02 : 1 }],
                      },
                    ]}
                    onPress={() => setActiveShortcutSubjectId(subject.id)}
                    activeOpacity={0.88}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isActive }}
                  >
                    <View style={[styles.studyShortcutSubjectCardIcon, { backgroundColor: dark ? hexToRgba(subjectTheme.accent, 0.18) : '#FFFFFFCC' }]}>
                      <Ionicons name={subjectTheme.icon} size={20} color={subjectTheme.accent} />
                    </View>
                    <Text
                      style={[
                        styles.studyShortcutSubjectCardText,
                        { color: isActive ? textPrimary : textSecondary },
                      ]}
                      numberOfLines={2}
                    >
                      {subject.subjectName}
                    </Text>
                  </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>
            )}
            <View style={styles.studyShortcutActionsHeader}>
              <Text style={[styles.studyShortcutSectionLabel, { color: textSecondary }]}>Study actions</Text>
            </View>
            <View style={styles.studyShortcutGrid}>
              {shortcutActions.map(action => (
                <TouchableOpacity
                  key={action.key}
                  style={[
                    styles.studyShortcutTile,
                    {
                      backgroundColor: action.backgroundColor,
                      borderColor: dark ? '#24314A' : '#E7EEF8',
                    },
                  ]}
                  onPress={() => router.push(action.route as any)}
                  activeOpacity={0.82}
                  accessibilityRole="button"
                >
                  <View style={styles.studyShortcutTileTop}>
                    <View style={[styles.studyShortcutTileIcon, { backgroundColor: action.accentColor + '14' }]}>
                      <Ionicons name={action.icon} size={18} color={action.iconColor} />
                    </View>
                    <Ionicons name="arrow-forward" size={16} color={action.accentColor} />
                  </View>
                  <Text style={[styles.studyShortcutTileTitle, { color: textPrimary }]}>{action.title}</Text>
                  <Text style={[styles.studyShortcutTileDescription, { color: textSecondary }]}>
                    {action.description}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {/* ── QUICK ACTIONS ── */}
        <View style={[styles.quickActionsBar, { backgroundColor: surfaceCard, borderColor }]}>
          {([
            {
              icon: 'document-text-outline' as IoniconsName,
              label: 'Past Papers',
              route: registeredSubject
                ? { pathname: '/quiz/past-papers', params: { subjectId: registeredSubject.id } }
                : '/curriculum',
            },
            { icon: 'bar-chart-outline' as IoniconsName, label: 'My Results', route: '/(tabs)/results' },
            { icon: 'help-circle-outline' as IoniconsName, label: 'Practice', route: '/(tabs)/practice' },
            { icon: 'person-outline' as IoniconsName, label: 'Profile', route: '/(tabs)/profile' },
          ] as { icon: IoniconsName; label: string; route: any }[]).map(qa => (
            <TouchableOpacity key={qa.label} style={styles.quickAction} onPress={() => router.push(qa.route as any)} activeOpacity={0.75}>
              <View style={[styles.quickActionIcon, { backgroundColor: Colors.primary + '14' }]}>
                <Ionicons name={qa.icon} size={20} color={Colors.primary} />
              </View>
              <Text style={[styles.quickActionLabel, { color: textSecondary }]}>{qa.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* ── CHOOSE YOUR BOARD ── */}
        <View style={styles.sectionWrapper}>
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.sectionTitle, { color: textPrimary }]}>Choose Your Board</Text>
            <TouchableOpacity onPress={() => router.push('/curriculum')} activeOpacity={0.7}>
              <Text style={styles.seeAllLink}>See all</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.boardGrid}>
            {boardsLoading ? (
              <><BoardSkeleton /><BoardSkeleton /><BoardSkeleton /></>
            ) : boardsError ? (
              <View style={[styles.emptyBoards, { backgroundColor: surfaceCard, borderColor }]}>
                <Ionicons name="cloud-offline-outline" size={36} color={Colors.outlineVariant} />
                <Text style={[styles.emptyBoardsText, { color: textSecondary }]}>Couldn't load boards.</Text>
                <TouchableOpacity onPress={() => refetchBoards()} activeOpacity={0.8} style={styles.retryBtn}>
                  <Ionicons name="refresh-outline" size={14} color={Colors.onPrimary} />
                  <Text style={styles.retryBtnText}>Retry</Text>
                </TouchableOpacity>
              </View>
            ) : boards.length === 0 ? (
              <View style={[styles.emptyBoards, { backgroundColor: surfaceCard, borderColor }]}>
                <Ionicons name="folder-open-outline" size={36} color={Colors.outlineVariant} />
                <Text style={[styles.emptyBoardsText, { color: textSecondary }]}>No boards available yet.</Text>
              </View>
            ) : (
              boards.map(board => {
                const color = getBoardColor(board.boardKey);
                const icon = getBoardIcon(board.boardKey);
                return (
                  <TouchableOpacity
                    key={board.id}
                    style={[styles.boardCard, { backgroundColor: surfaceCard, borderColor, borderTopColor: color }]}
                    activeOpacity={0.82}
                    onPress={() => router.push(`/curriculum/${board.boardKey}`)}
                  >
                    <View style={[styles.boardIconWrap, { backgroundColor: color + '18' }]}>
                      <Ionicons name={icon} size={26} color={color} />
                    </View>
                    <Text style={[styles.boardShortName, { color: textPrimary }]}>{board.displayName}</Text>
                    <Text style={[styles.boardFullName, { color: textSecondary }]} numberOfLines={2}>{board.fullName}</Text>
                    <View style={[styles.boardExplorePill, { backgroundColor: color + '14' }]}>
                      <Text style={[styles.boardExplorePillText, { color }]}>Explore</Text>
                      <Ionicons name="arrow-forward" size={13} color={color} />
                    </View>
                  </TouchableOpacity>
                );
              })
            )}
          </View>
        </View>

        {/* ── FEATURES SECTION ── */}
        <View style={styles.sectionWrapper}>
          <Text style={[styles.sectionTitle, { color: textPrimary, marginBottom: 14 }]}>Everything You Need</Text>
          <View style={styles.featuresGrid}>
            {FEATURES.map(feat => (
              <View key={feat.title} style={[styles.featureCard, { backgroundColor: surfaceCard, borderColor }]}>
                <View style={[styles.featureIconWrap, { backgroundColor: feat.color + '16' }]}>
                  <Ionicons name={feat.icon} size={22} color={feat.color} />
                </View>
                <Text style={[styles.featureTitle, { color: textPrimary }]}>{feat.title}</Text>
                <Text style={[styles.featureDesc, { color: textSecondary }]}>{feat.desc}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* ── FOOTER ── */}
        <View style={[styles.footer, { backgroundColor: surfaceCard, borderColor }]}>
          <View style={styles.footerBrandBlock}>
            <View style={styles.footerLogoRow}>
              <View style={styles.footerLogoIcon}>
                <Text style={styles.footerLogoIconText}>E</Text>
              </View>
              <Text style={[styles.footerLogoName, { color: Colors.primary }]}>ExamsValley</Text>
            </View>
            <Text style={[styles.footerTagline, { color: textSecondary }]}>
              Your complete exam preparation platform
            </Text>
          </View>
          <View style={styles.footerLinksGrid}>
            {['Past Papers', 'Study Notes', 'Timetables', 'Syllabus'].map(link => (
              <TouchableOpacity
                key={link}
                style={[styles.footerLinkChip, { borderColor, backgroundColor: dark ? '#151B2C' : '#F8FAFC' }]}
                onPress={() => router.push('/curriculum')}
                activeOpacity={0.78}
              >
                <Text style={[styles.footerLink, { color: textPrimary }]}>{link}</Text>
                <Ionicons name="arrow-forward" size={14} color={Colors.primary} />
              </TouchableOpacity>
            ))}
          </View>
          <View style={[styles.footerBottomRow, { borderTopColor: borderColor }]}>
            <Text style={[styles.footerCopy, { color: textSecondary }]}>
              © {new Date().getFullYear()} ExamsValley
            </Text>
            <Text style={[styles.footerVersion, { color: textSecondary }]}>Version 1.0.0</Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },

  /* Logo bar */
  logoBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  logoRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logoIconWrap: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: Colors.primary,
    alignItems: 'center', justifyContent: 'center',
  },
  logoIconText: { fontSize: 18, fontFamily: 'Lexend_700Bold', color: '#fff' },
  logoTitle: { fontSize: 17, fontFamily: 'Lexend_700Bold', lineHeight: 20 },
  logoTagline: { fontSize: 11, fontFamily: 'SourceSans3_400Regular', lineHeight: 14 },
  notifBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },

  /* Hero */
  heroSection: {
    paddingHorizontal: 20,
    paddingTop: 40,
    paddingBottom: 36,
    overflow: 'hidden',
    position: 'relative',
  },
  radialBand: {
    position: 'absolute',
    width: 500,
    height: 500,
    borderRadius: 250,
    top: -200,
    right: -150,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  blob1: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    top: -60,
    right: -60,
  },
  blob1Light: { backgroundColor: 'rgba(255,255,255,0.10)' },
  blob1Dark: { backgroundColor: Colors.primary + '22' },
  blob2: {
    position: 'absolute',
    width: 160,
    height: 160,
    borderRadius: 80,
    bottom: -40,
    left: -40,
  },
  blob2Light: { backgroundColor: 'rgba(255,255,255,0.08)' },
  blob2Dark: { backgroundColor: Colors.tertiary + '1A' },
  blob3: {
    position: 'absolute',
    width: 100,
    height: 100,
    borderRadius: 50,
    bottom: 20,
    right: 40,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  heroContent: { zIndex: 1 },
  heroBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 12, paddingVertical: 6,
    borderRadius: Colors.radiusFull, marginBottom: 16,
  },
  heroBadgeText: { fontSize: 12, fontFamily: 'SourceSans3_600SemiBold', letterSpacing: 0.2 },
  heroHeadline: {
    fontSize: 32, fontFamily: 'Lexend_700Bold',
    lineHeight: 40, marginBottom: 12,
  },
  heroSubheading: {
    fontSize: 15, fontFamily: 'SourceSans3_400Regular',
    lineHeight: 22, marginBottom: 28,
  },
  ctaRow: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  ctaPrimary: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 20, paddingVertical: 13,
    borderRadius: Colors.radiusFull,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15, shadowRadius: 6, elevation: 3,
  },
  ctaPrimaryText: { fontSize: 14, fontFamily: 'Lexend_600SemiBold' },
  ctaSecondary: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 20, paddingVertical: 12,
    borderRadius: Colors.radiusFull, borderWidth: 1.5,
  },
  ctaSecondaryText: { fontSize: 14, fontFamily: 'Lexend_600SemiBold' },

  /* Study shortcut */
  studyShortcut: {
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 24,
    borderWidth: 1,
    padding: 16,
  },
  studyShortcutHero: {
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    gap: 12,
  },
  studyShortcutHeroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  studyShortcutHeroIcon: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  studyShortcutHeroMeta: {
    flex: 1,
    gap: 3,
  },
  studyShortcutLabel: {
    fontSize: 12,
    fontFamily: 'SourceSans3_600SemiBold',
    textTransform: 'uppercase',
    letterSpacing: 0.7,
  },
  studyShortcutHeroCount: {
    fontSize: 14,
    fontFamily: 'SourceSans3_600SemiBold',
  },
  studyShortcutHeroTitle: {
    fontSize: 28,
    lineHeight: 34,
    fontFamily: 'Lexend_700Bold',
  },
  studyShortcutHeroSubtitle: {
    fontSize: 14,
    fontFamily: 'SourceSans3_400Regular',
    lineHeight: 20,
  },
  studyShortcutSubjectsWrap: {
    marginTop: 18,
  },
  studyShortcutSectionLabel: {
    fontSize: 12,
    fontFamily: 'SourceSans3_600SemiBold',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 10,
  },
  studyShortcutSubjects: {
    flexDirection: 'row',
    paddingRight: 6,
  },
  studyShortcutSubjectCard: {
    width: 104,
    minHeight: 76,
    borderRadius: 18,
    borderWidth: 2,
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginRight: 10,
    justifyContent: 'space-between',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
  },
  studyShortcutSubjectCardIcon: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  studyShortcutSubjectCardText: {
    fontSize: 13,
    fontFamily: 'SourceSans3_600SemiBold',
    lineHeight: 16,
  },
  studyShortcutActionsHeader: {
    marginTop: 18,
  },
  studyShortcutGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 2,
  },
  studyShortcutTile: {
    width: '48.5%',
    minHeight: 140,
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.05,
    shadowRadius: 14,
    elevation: 2,
  },
  studyShortcutTileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  studyShortcutTileIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  studyShortcutTileTitle: {
    fontSize: 16,
    fontFamily: 'Lexend_700Bold',
    lineHeight: 21,
  },
  studyShortcutTileDescription: {
    marginTop: 6,
    fontSize: 13,
    fontFamily: 'SourceSans3_400Regular',
    lineHeight: 18,
  },

  /* Quick actions */
  quickActionsBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: Colors.radiusLg,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 8,
  },
  quickAction: { alignItems: 'center', gap: 6, flex: 1 },
  quickActionIcon: {
    width: 44, height: 44, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center',
  },
  quickActionLabel: { fontSize: 11, fontFamily: 'SourceSans3_600SemiBold', textAlign: 'center' },

  /* Section shared */
  sectionWrapper: { paddingHorizontal: 16, marginTop: 24 },
  sectionHeaderRow: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', marginBottom: 14,
  },
  sectionTitle: { fontSize: 18, fontFamily: 'Lexend_700Bold' },
  seeAllLink: { fontSize: 13, fontFamily: 'SourceSans3_600SemiBold', color: Colors.primary },

  /* Board grid */
  boardGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  boardCard: {
    width: '47%', borderRadius: Colors.radiusLg,
    padding: 14, borderTopWidth: 3, borderWidth: 1,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05, shadowRadius: 6, elevation: 2,
  },
  boardIconWrap: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  boardShortName: { fontSize: 17, fontFamily: 'Lexend_700Bold', marginBottom: 2 },
  boardFullName: { fontSize: 11, fontFamily: 'SourceSans3_400Regular', lineHeight: 16, marginBottom: 12 },
  boardExplorePill: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 4, paddingVertical: 7, borderRadius: Colors.radiusFull,
  },
  boardExplorePillText: { fontSize: 12, fontFamily: 'SourceSans3_600SemiBold' },
  emptyBoards: { flex: 1, alignItems: 'center', paddingVertical: 32, borderRadius: Colors.radiusLg, borderWidth: 1, gap: 8 },
  emptyBoardsText: { fontSize: 14, fontFamily: 'SourceSans3_400Regular' },
  retryBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: Colors.primary, paddingHorizontal: 18,
    paddingVertical: 9, borderRadius: Colors.radiusFull, marginTop: 4,
  },
  retryBtnText: { fontSize: 13, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onPrimary },

  /* Features */
  featuresGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  featureCard: {
    width: '47%', borderRadius: Colors.radiusLg, padding: 16,
    borderWidth: 1, shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04, shadowRadius: 4, elevation: 1, gap: 8,
  },
  featureIconWrap: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  featureTitle: { fontSize: 14, fontFamily: 'Lexend_600SemiBold' },
  featureDesc: { fontSize: 12, fontFamily: 'SourceSans3_400Regular', lineHeight: 17 },

  /* Footer */
  footer: {
    marginTop: 32,
    marginHorizontal: 16,
    marginBottom: 16,
    padding: 18,
    borderRadius: 24,
    borderWidth: 1,
    gap: 16,
  },
  footerBrandBlock: {
    gap: 6,
  },
  footerLogoRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  footerLogoIcon: {
    width: 28, height: 28, borderRadius: 8,
    backgroundColor: Colors.primary,
    alignItems: 'center', justifyContent: 'center',
  },
  footerLogoIconText: { fontSize: 14, fontFamily: 'Lexend_700Bold', color: '#fff' },
  footerLogoName: { fontSize: 16, fontFamily: 'Lexend_700Bold' },
  footerTagline: { fontSize: 13, fontFamily: 'SourceSans3_400Regular', lineHeight: 18 },
  footerLinksGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  footerLinkChip: {
    width: '48%',
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footerLink: { fontSize: 12, fontFamily: 'SourceSans3_600SemiBold' },
  footerBottomRow: {
    paddingTop: 14,
    borderTopWidth: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  footerCopy: { fontSize: 11, fontFamily: 'SourceSans3_400Regular', flex: 1 },
  footerVersion: { fontSize: 11, fontFamily: 'SourceSans3_400Regular' },
});
