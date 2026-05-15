import React from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, Platform, ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { Colors } from '@/constants/colors';
import { api, CurriculumBoard } from '@/lib/api';

const BOARD_COLORS: Record<string, string> = {
  caie: Colors.primary,
  pearson: Colors.secondary,
  ib: Colors.tertiary,
  aqa: Colors.accentWarning,
  ocr: Colors.accentError,
  edexcel: Colors.secondary,
};

function getBoardColor(key: string): string {
  const lower = (key || '').toLowerCase();
  for (const k of Object.keys(BOARD_COLORS)) {
    if (lower.includes(k)) return BOARD_COLORS[k];
  }
  return Colors.primary;
}

function getBoardIcon(key: string): string {
  const lower = (key || '').toLowerCase();
  if (lower.includes('ib')) return 'globe-outline';
  if (lower.includes('pearson') || lower.includes('edexcel')) return 'school-outline';
  if (lower.includes('aqa') || lower.includes('ocr')) return 'ribbon-outline';
  return 'library-outline';
}

export default function LibraryScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const { data: boards = [], isLoading, isError, refetch } = useQuery<CurriculumBoard[]>({
    queryKey: ['curriculum-boards'],
    queryFn: () => api.get<CurriculumBoard[]>('/api/curriculum/boards'),
    staleTime: 10 * 60 * 1000,
  });

  return (
    <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 0) }]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>ExamsValley</Text>
        <TouchableOpacity style={styles.iconBtn} onPress={() => router.push('/announcements')}>
          <Ionicons name="notifications-outline" size={22} color={Colors.primary} />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>
        <View style={styles.hero}>
          <Text style={styles.heroTitle}>Past Papers & Notes</Text>
          <Text style={styles.heroSubtitle}>Browse by exam board, qualification, and subject</Text>
        </View>

        <View style={styles.infoCard}>
          <Ionicons name="information-circle-outline" size={18} color={Colors.primary} />
          <Text style={styles.infoText}>
            Access past papers, mark schemes, grade thresholds, examiner reports and study notes.
          </Text>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Select Exam Board</Text>
        </View>

        {isLoading ? (
          <ActivityIndicator color={Colors.primary} style={{ marginVertical: 40 }} />
        ) : isError ? (
          <View style={styles.emptyState}>
            <Ionicons name="cloud-offline-outline" size={48} color={Colors.outlineVariant} />
            <Text style={styles.emptyTitle}>Couldn't Load Boards</Text>
            <Text style={styles.emptyDesc}>Check your connection and try again.</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={() => refetch()}>
              <Ionicons name="refresh-outline" size={14} color={Colors.onPrimary} />
              <Text style={styles.retryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : boards.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="folder-open-outline" size={48} color={Colors.outlineVariant} />
            <Text style={styles.emptyTitle}>No Boards Available</Text>
            <Text style={styles.emptyDesc}>Exam boards will appear here once configured.</Text>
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
                    <Ionicons name={icon as any} size={28} color={color} />
                  </View>
                  <Text style={styles.boardShortName}>{board.displayName}</Text>
                  <Text style={styles.boardFullName} numberOfLines={2}>{board.fullName}</Text>
                  {board.description ? (
                    <Text style={styles.boardDesc} numberOfLines={2}>{board.description}</Text>
                  ) : null}
                  <View style={[styles.exploreBtn, { backgroundColor: color + '12' }]}>
                    <Text style={[styles.exploreBtnText, { color }]}>Explore</Text>
                    <Ionicons name="chevron-forward" size={14} color={color} />
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        <View style={styles.resourceTypesSection}>
          <Text style={styles.sectionTitle}>Resource Types</Text>
          <View style={styles.resourceTypeGrid}>
            {[
              { label: 'Past Papers', icon: 'document-text-outline', color: Colors.primary },
              { label: 'Mark Schemes', icon: 'checkmark-circle-outline', color: Colors.secondary },
              { label: 'Grade Thresholds', icon: 'bar-chart-outline', color: Colors.accentWarning },
              { label: 'Examiner Reports', icon: 'clipboard-outline', color: Colors.tertiary },
              { label: 'Notes & Resources', icon: 'book-outline', color: Colors.accentSuccess },
              { label: 'Inserts', icon: 'documents-outline', color: Colors.accentError },
            ].map(rt => (
              <View key={rt.label} style={styles.resourceTypeItem}>
                <View style={[styles.resourceTypeIcon, { backgroundColor: rt.color + '15' }]}>
                  <Ionicons name={rt.icon as any} size={20} color={rt.color} />
                </View>
                <Text style={styles.resourceTypeLabel}>{rt.label}</Text>
              </View>
            ))}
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
    paddingVertical: 12,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderSubtle,
  },
  headerTitle: { fontSize: 20, fontFamily: 'Lexend_700Bold', color: Colors.primary },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  hero: { paddingHorizontal: 16, paddingTop: 20, paddingBottom: 12 },
  heroTitle: { fontSize: 28, fontFamily: 'Lexend_700Bold', color: Colors.onSurface, marginBottom: 4 },
  heroSubtitle: { fontSize: 15, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginHorizontal: 16,
    marginBottom: 20,
    backgroundColor: Colors.primary + '0E',
    borderRadius: Colors.radiusMd,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.primary + '20',
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.textSecondary,
    lineHeight: 19,
  },
  sectionHeader: { paddingHorizontal: 16, marginBottom: 12 },
  sectionTitle: { fontSize: 17, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary },
  boardGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 12,
    gap: 12,
    marginBottom: 28,
  },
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
    width: 52,
    height: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  boardShortName: {
    fontSize: 18,
    fontFamily: 'Lexend_700Bold',
    color: Colors.textPrimary,
    marginBottom: 2,
  },
  boardFullName: {
    fontSize: 12,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.textSecondary,
    marginBottom: 8,
    lineHeight: 17,
  },
  boardDesc: {
    fontSize: 12,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.outlineVariant,
    marginBottom: 12,
    lineHeight: 17,
  },
  exploreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 7,
    borderRadius: Colors.radiusFull,
    marginTop: 'auto',
  },
  exploreBtnText: { fontSize: 13, fontFamily: 'SourceSans3_600SemiBold' },
  emptyState: { alignItems: 'center', paddingVertical: 48, paddingHorizontal: 32, gap: 8 },
  emptyTitle: { fontSize: 17, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary },
  emptyDesc: {
    fontSize: 14,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: Colors.radiusFull,
    marginTop: 8,
  },
  retryBtnText: { fontSize: 14, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onPrimary },
  resourceTypesSection: { paddingHorizontal: 16, marginBottom: 24 },
  resourceTypeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 12,
  },
  resourceTypeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.surfaceCard,
    borderRadius: Colors.radiusMd,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  resourceTypeIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resourceTypeLabel: {
    fontSize: 13,
    fontFamily: 'SourceSans3_600SemiBold',
    color: Colors.textPrimary,
  },
});
