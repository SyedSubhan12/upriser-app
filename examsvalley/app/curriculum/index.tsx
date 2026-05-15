import React from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, Platform, ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import type { ComponentProps } from 'react';
import { Colors } from '@/constants/colors';
import { curriculumApi, CurriculumBoard } from '@/lib/api';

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
  ib: 'globe-outline',
  pearson: 'school-outline',
  edexcel: 'school-outline',
  aqa: 'ribbon-outline',
  ocr: 'ribbon-outline',
  caie: 'library-outline',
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

export default function CurriculumIndexScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const { data: boards = [], isLoading, isError, refetch } = useQuery<CurriculumBoard[]>({
    queryKey: ['curriculum-boards'],
    queryFn: curriculumApi.getBoards,
    staleTime: 10 * 60 * 1000,
  });

  return (
    <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 0) }]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={22} color={Colors.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Exam Boards</Text>
        <View style={styles.iconBtn} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>
        <View style={styles.hero}>
          <Text style={styles.heroTitle}>Past Papers & Notes</Text>
          <Text style={styles.heroSubtitle}>Select an exam board to begin browsing</Text>
        </View>

        {isLoading ? (
          <ActivityIndicator color={Colors.primary} style={{ marginVertical: 48 }} />
        ) : isError ? (
          <View style={styles.emptyState}>
            <Ionicons name="cloud-offline-outline" size={48} color={Colors.outlineVariant} />
            <Text style={styles.emptyTitle}>Couldn't Load Boards</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={() => refetch()}>
              <Text style={styles.retryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.boardGrid}>
            {boards.map(board => {
              const color = getBoardColor(board.boardKey);
              const icon = getBoardIcon(board.boardKey);
              return (
                <TouchableOpacity
                  key={board.id}
                  style={[styles.boardCard, { borderTopColor: color }]}
                  activeOpacity={0.82}
                  onPress={() => router.push(`/curriculum/${board.boardKey}`)}
                >
                  <View style={[styles.boardIconWrap, { backgroundColor: color + '15' }]}>
                    <Ionicons name={icon} size={28} color={color} />
                  </View>
                  <Text style={styles.boardShortName}>{board.displayName}</Text>
                  <Text style={styles.boardFullName} numberOfLines={2}>{board.fullName}</Text>
                  <View style={[styles.exploreBtn, { backgroundColor: color + '12' }]}>
                    <Text style={[styles.exploreBtnText, { color }]}>Explore</Text>
                    <Ionicons name="chevron-forward" size={13} color={color} />
                  </View>
                </TouchableOpacity>
              );
            })}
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
    paddingHorizontal: 8,
    paddingVertical: 12,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderSubtle,
  },
  backBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: {
    flex: 1, fontSize: 18, fontFamily: 'Lexend_700Bold', color: Colors.textPrimary, textAlign: 'center',
  },
  iconBtn: { width: 44 },
  hero: { paddingHorizontal: 16, paddingTop: 20, paddingBottom: 16 },
  heroTitle: { fontSize: 26, fontFamily: 'Lexend_700Bold', color: Colors.onSurface, marginBottom: 4 },
  heroSubtitle: { fontSize: 14, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  boardGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 12, gap: 12, marginBottom: 24 },
  boardCard: {
    width: '47%',
    backgroundColor: Colors.surfaceCard,
    borderRadius: Colors.radiusLg,
    padding: 16,
    borderTopWidth: 3,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  boardIconWrap: {
    width: 52, height: 52, borderRadius: 14,
    alignItems: 'center', justifyContent: 'center', marginBottom: 12,
  },
  boardShortName: { fontSize: 18, fontFamily: 'Lexend_700Bold', color: Colors.textPrimary, marginBottom: 2 },
  boardFullName: {
    fontSize: 11, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary, marginBottom: 12, lineHeight: 16,
  },
  exploreBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 4, paddingVertical: 7, borderRadius: Colors.radiusFull,
  },
  exploreBtnText: { fontSize: 13, fontFamily: 'SourceSans3_600SemiBold' },
  emptyState: { alignItems: 'center', paddingVertical: 60, gap: 8 },
  emptyTitle: { fontSize: 17, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary },
  retryBtn: {
    backgroundColor: Colors.primary, paddingHorizontal: 20, paddingVertical: 10,
    borderRadius: Colors.radiusFull, marginTop: 8,
  },
  retryBtnText: { fontSize: 14, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onPrimary },
});
