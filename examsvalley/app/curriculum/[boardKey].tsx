import React from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, Platform, ActivityIndicator,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { Colors } from '@/constants/colors';
import { api, CurriculumBoard, Qualification } from '@/lib/api';

const QUAL_COLORS = [Colors.primary, Colors.secondary, Colors.tertiary, Colors.accentWarning, Colors.accentError];

export default function QualificationsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { boardKey } = useLocalSearchParams<{ boardKey: string }>();

  const { data: boards = [] } = useQuery<CurriculumBoard[]>({
    queryKey: ['curriculum-boards'],
    queryFn: () => api.get<CurriculumBoard[]>('/api/curriculum/boards'),
    staleTime: 10 * 60 * 1000,
  });

  const board = boards.find(b => b.boardKey === boardKey);

  const { data: quals = [], isLoading, isError, refetch } = useQuery<Qualification[]>({
    queryKey: ['curriculum-quals', boardKey],
    queryFn: () => api.get<Qualification[]>(`/api/curriculum/boards/${boardKey}/qualifications`),
    staleTime: 10 * 60 * 1000,
    enabled: !!boardKey,
  });

  return (
    <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 0) }]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={22} color={Colors.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {board?.displayName || (boardKey || '').toUpperCase()}
        </Text>
        <View style={styles.iconBtn} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>
        <View style={styles.hero}>
          <Text style={styles.heroTitle}>{board?.fullName || ''}</Text>
          <Text style={styles.heroSubtitle}>Select a qualification to browse subjects</Text>
        </View>

        {isLoading ? (
          <ActivityIndicator color={Colors.primary} style={{ marginVertical: 40 }} />
        ) : isError ? (
          <View style={styles.emptyState}>
            <Ionicons name="cloud-offline-outline" size={48} color={Colors.outlineVariant} />
            <Text style={styles.emptyTitle}>Couldn't Load Qualifications</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={() => refetch()}>
              <Ionicons name="refresh-outline" size={14} color={Colors.onPrimary} />
              <Text style={styles.retryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : quals.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="folder-open-outline" size={48} color={Colors.outlineVariant} />
            <Text style={styles.emptyTitle}>No Qualifications Found</Text>
            <Text style={styles.emptyDesc}>No qualifications are available for this board yet.</Text>
          </View>
        ) : (
          <View style={styles.qualList}>
            {quals.map((qual, idx) => {
              const color = QUAL_COLORS[idx % QUAL_COLORS.length];
              return (
                <TouchableOpacity
                  key={qual.id}
                  style={styles.qualCard}
                  activeOpacity={0.82}
                  onPress={() => router.push(`/curriculum/subjects/${qual.id}?qualName=${encodeURIComponent(qual.displayName)}&boardKey=${boardKey}`)}
                >
                  <View style={[styles.qualIconWrap, { backgroundColor: color + '15' }]}>
                    <Ionicons name="ribbon-outline" size={26} color={color} />
                  </View>
                  <View style={styles.qualInfo}>
                    <Text style={styles.qualName}>{qual.displayName}</Text>
                    <Text style={styles.qualKey}>{qual.qualKey}</Text>
                    {qual.hasBranching && (
                      <View style={styles.branchBadge}>
                        <Ionicons name="git-branch-outline" size={11} color={Colors.textSecondary} />
                        <Text style={styles.branchBadgeText}>Has variants</Text>
                      </View>
                    )}
                  </View>
                  <Ionicons name="chevron-forward" size={20} color={Colors.outlineVariant} />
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
    flex: 1,
    fontSize: 18,
    fontFamily: 'Lexend_700Bold',
    color: Colors.textPrimary,
    textAlign: 'center',
  },
  iconBtn: { width: 44 },
  hero: { paddingHorizontal: 16, paddingTop: 20, paddingBottom: 16 },
  heroTitle: { fontSize: 22, fontFamily: 'Lexend_700Bold', color: Colors.onSurface, marginBottom: 4 },
  heroSubtitle: { fontSize: 14, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  qualList: { paddingHorizontal: 16, gap: 10, marginBottom: 24 },
  qualCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceCard,
    borderRadius: Colors.radiusLg,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
    gap: 14,
  },
  qualIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qualInfo: { flex: 1 },
  qualName: { fontSize: 16, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary, marginBottom: 2 },
  qualKey: {
    fontSize: 12,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  branchBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    backgroundColor: Colors.borderSubtle,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Colors.radiusFull,
  },
  branchBadgeText: { fontSize: 11, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  emptyState: { alignItems: 'center', paddingVertical: 60, paddingHorizontal: 32, gap: 8 },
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
});
