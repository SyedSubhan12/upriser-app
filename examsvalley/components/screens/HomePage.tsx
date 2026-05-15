import React, { useEffect, useRef } from 'react';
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
import { curriculumApi, CurriculumBoard } from '@/lib/api';
import type { ComponentProps } from 'react';

type IoniconsName = ComponentProps<typeof Ionicons>['name'];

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

const MARQUEE_TEXT = 'Past Papers  •  Study Notes  •  Timetables  •  Syllabus  •  ';

const FEATURES = [
  {
    icon: 'document-text-outline' as IoniconsName,
    title: 'Past Papers',
    desc: 'Thousands of real exam papers sorted by board, year & session.',
    color: Colors.primary,
  },
  {
    icon: 'book-outline' as IoniconsName,
    title: 'Study Notes',
    desc: 'Concise, curriculum-aligned notes for every subject.',
    color: Colors.secondary,
  },
  {
    icon: 'calendar-outline' as IoniconsName,
    title: 'Timetables',
    desc: 'Official exam timetables always up to date.',
    color: Colors.tertiary,
  },
  {
    icon: 'list-outline' as IoniconsName,
    title: 'Syllabus Guide',
    desc: 'Full syllabus breakdowns so you never miss a topic.',
    color: Colors.accentWarning,
  },
];

function SkeletonBox({ width, height, radius = 8, style }: { width: number | string; height: number; radius?: number; style?: object }) {
  const opacity = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.4, duration: 700, useNativeDriver: true }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={[
        { width, height, borderRadius: radius, backgroundColor: Colors.outlineVariant + '60', opacity },
        style,
      ]}
    />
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
        useNativeDriver: true,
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
  container: {
    overflow: 'hidden',
    height: 32,
    justifyContent: 'center',
    marginBottom: 20,
  },
  track: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  text: {
    fontSize: 13,
    fontFamily: 'SourceSans3_600SemiBold',
    color: Colors.primary + 'AA',
    letterSpacing: 0.3,
  },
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

  useEffect(() => {
    Animated.parallel([
      Animated.timing(heroOpacity, { toValue: 1, duration: 700, useNativeDriver: true }),
      Animated.timing(heroTranslateY, { toValue: 0, duration: 700, useNativeDriver: true }),
    ]).start();

    const blobAnim = Animated.loop(
      Animated.sequence([
        Animated.timing(blob1Scale, { toValue: 1.18, duration: 3200, useNativeDriver: true }),
        Animated.timing(blob1Scale, { toValue: 1, duration: 3200, useNativeDriver: true }),
      ])
    );
    const blobAnim2 = Animated.loop(
      Animated.sequence([
        Animated.timing(blob2Scale, { toValue: 1.12, duration: 2800, useNativeDriver: true }),
        Animated.timing(blob2Scale, { toValue: 0.92, duration: 2800, useNativeDriver: true }),
      ])
    );
    blobAnim.start();
    blobAnim2.start();
    return () => {
      blobAnim.stop();
      blobAnim2.stop();
    };
  }, [heroOpacity, heroTranslateY, blob1Scale, blob2Scale]);

  const { data: boards = [], isLoading: boardsLoading, isError: boardsError, refetch: refetchBoards } = useQuery<CurriculumBoard[]>({
    queryKey: ['curriculum-boards'],
    queryFn: curriculumApi.getBoards,
    staleTime: 10 * 60 * 1000,
  });

  const bg = dark ? '#0F1117' : Colors.surfaceBackground;
  const surfaceCard = dark ? '#1C1F2E' : Colors.surfaceCard;
  const textPrimary = dark ? '#F1F5F9' : Colors.textPrimary;
  const textSecondary = dark ? '#94A3B8' : Colors.textSecondary;
  const borderColor = dark ? '#2D3148' : Colors.borderSubtle;
  const heroBg = dark ? '#0A0E1A' : Colors.primary + 'F2';

  return (
    <View style={[styles.container, { backgroundColor: bg, paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 0) }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: Platform.OS === 'web' ? 40 : 110 }}
      >
        {/* ── HERO SECTION ── */}
        <View style={[styles.heroSection, { backgroundColor: heroBg }]}>
          {/* Animated background blobs */}
          <Animated.View
            style={[
              styles.blob1,
              { transform: [{ scale: blob1Scale }], pointerEvents: 'none' },
              dark ? styles.blob1Dark : styles.blob1Light,
            ]}
          />
          <Animated.View
            style={[
              styles.blob2,
              { transform: [{ scale: blob2Scale }], pointerEvents: 'none' },
              dark ? styles.blob2Dark : styles.blob2Light,
            ]}
          />

          <Animated.View
            style={[styles.heroContent, { opacity: heroOpacity, transform: [{ translateY: heroTranslateY }] }]}
          >
            {/* Pill badge */}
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

            {/* CTA buttons */}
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
              <>
                <BoardSkeleton />
                <BoardSkeleton />
                <BoardSkeleton />
              </>
            ) : boardsError ? (
              <View style={[styles.emptyBoards, { backgroundColor: surfaceCard, borderColor }]}>
                <Ionicons name="cloud-offline-outline" size={36} color={Colors.outlineVariant} />
                <Text style={[styles.emptyBoardsText, { color: textSecondary }]}>
                  Couldn't load boards.
                </Text>
                <TouchableOpacity onPress={() => refetchBoards()} activeOpacity={0.8} style={styles.retryBtn}>
                  <Ionicons name="refresh-outline" size={14} color={Colors.onPrimary} />
                  <Text style={styles.retryBtnText}>Retry</Text>
                </TouchableOpacity>
              </View>
            ) : boards.length === 0 ? (
              <View style={[styles.emptyBoards, { backgroundColor: surfaceCard, borderColor }]}>
                <Ionicons name="folder-open-outline" size={36} color={Colors.outlineVariant} />
                <Text style={[styles.emptyBoardsText, { color: textSecondary }]}>
                  No boards available yet.
                </Text>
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
                    <Text style={[styles.boardFullName, { color: textSecondary }]} numberOfLines={2}>
                      {board.fullName}
                    </Text>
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
          <Text style={[styles.sectionTitle, { color: textPrimary, marginBottom: 14 }]}>
            Everything You Need
          </Text>
          <View style={styles.featuresGrid}>
            {FEATURES.map(feat => (
              <View
                key={feat.title}
                style={[styles.featureCard, { backgroundColor: surfaceCard, borderColor }]}
              >
                <View style={[styles.featureIconWrap, { backgroundColor: feat.color + '16' }]}>
                  <Ionicons name={feat.icon} size={22} color={feat.color} />
                </View>
                <Text style={[styles.featureTitle, { color: textPrimary }]}>{feat.title}</Text>
                <Text style={[styles.featureDesc, { color: textSecondary }]}>{feat.desc}</Text>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  /* Hero */
  heroSection: {
    paddingHorizontal: 20,
    paddingTop: 36,
    paddingBottom: 32,
    overflow: 'hidden',
    position: 'relative',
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
  heroContent: { zIndex: 1 },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Colors.radiusFull,
    marginBottom: 16,
  },
  heroBadgeText: {
    fontSize: 12,
    fontFamily: 'SourceSans3_600SemiBold',
    letterSpacing: 0.2,
  },
  heroHeadline: {
    fontSize: 30,
    fontFamily: 'Lexend_700Bold',
    lineHeight: 38,
    marginBottom: 10,
  },
  heroSubheading: {
    fontSize: 15,
    fontFamily: 'SourceSans3_400Regular',
    lineHeight: 22,
    marginBottom: 24,
  },
  ctaRow: {
    flexDirection: 'row',
    gap: 10,
    flexWrap: 'wrap',
  },
  ctaPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: Colors.radiusFull,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 3,
  },
  ctaPrimaryText: {
    fontSize: 14,
    fontFamily: 'Lexend_600SemiBold',
  },
  ctaSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: Colors.radiusFull,
    borderWidth: 1.5,
  },
  ctaSecondaryText: {
    fontSize: 14,
    fontFamily: 'Lexend_600SemiBold',
  },

  /* Section shared */
  sectionWrapper: {
    paddingHorizontal: 16,
    marginTop: 24,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: 'Lexend_700Bold',
  },
  seeAllLink: {
    fontSize: 13,
    fontFamily: 'SourceSans3_600SemiBold',
    color: Colors.primary,
  },

  /* Board grid */
  boardGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  boardCard: {
    width: '47%',
    borderRadius: Colors.radiusLg,
    padding: 14,
    borderTopWidth: 3,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  boardIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  boardShortName: {
    fontSize: 17,
    fontFamily: 'Lexend_700Bold',
    marginBottom: 2,
  },
  boardFullName: {
    fontSize: 11,
    fontFamily: 'SourceSans3_400Regular',
    lineHeight: 16,
    marginBottom: 12,
  },
  boardExplorePill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 7,
    borderRadius: Colors.radiusFull,
  },
  boardExplorePillText: {
    fontSize: 12,
    fontFamily: 'SourceSans3_600SemiBold',
  },
  emptyBoards: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 32,
    borderRadius: Colors.radiusLg,
    borderWidth: 1,
    gap: 8,
  },
  emptyBoardsText: {
    fontSize: 14,
    fontFamily: 'SourceSans3_400Regular',
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.primary,
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: Colors.radiusFull,
    marginTop: 4,
  },
  retryBtnText: {
    fontSize: 13,
    fontFamily: 'SourceSans3_600SemiBold',
    color: Colors.onPrimary,
  },

  /* Features */
  featuresGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  featureCard: {
    width: '47%',
    borderRadius: Colors.radiusLg,
    padding: 16,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
    gap: 8,
  },
  featureIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureTitle: {
    fontSize: 14,
    fontFamily: 'Lexend_600SemiBold',
  },
  featureDesc: {
    fontSize: 12,
    fontFamily: 'SourceSans3_400Regular',
    lineHeight: 17,
  },
});
