import React from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, Platform, ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/context/AuthContext';
import { Colors } from '@/constants/colors';
import * as Haptics from 'expo-haptics';
import { api } from '@/lib/api';

const MENU_SECTIONS = [
  {
    title: 'Account',
    items: [
      { label: 'Edit Profile', icon: 'person-outline', color: Colors.primary },
      { label: 'Change Password', icon: 'lock-closed-outline', color: Colors.primary },
      { label: 'Notification Settings', icon: 'notifications-outline', color: Colors.primary },
    ],
  },
  {
    title: 'Learning',
    items: [
      { label: 'Saved Quizzes', icon: 'bookmark-outline', color: Colors.secondary },
      { label: 'Study Schedule', icon: 'calendar-outline', color: Colors.secondary },
      { label: 'Downloads', icon: 'cloud-download-outline', color: Colors.secondary },
    ],
  },
  {
    title: 'Support',
    items: [
      { label: 'Help Center', icon: 'help-circle-outline', color: Colors.onSurfaceVariant },
      { label: 'Report a Problem', icon: 'flag-outline', color: Colors.onSurfaceVariant },
      { label: 'About ExamsValley', icon: 'information-circle-outline', color: Colors.onSurfaceVariant },
    ],
  },
];

interface UserStats {
  totalSessions?: number;
  totalCorrect?: number;
  totalQuestions?: number;
  averageScore?: number;
  currentStreak?: number;
}

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();

  const { data: stats } = useQuery<UserStats>({
    queryKey: ['user-stats', user?.id],
    queryFn: async () => {
      try {
        const sessions = await api.get<any[]>('/api/mcq/sessions');
        const completed = sessions.filter((s: any) => s.completedAt);
        const totalQ = completed.reduce((a: number, s: any) => a + (s.totalQuestions || 0), 0);
        const totalC = completed.reduce((a: number, s: any) => a + (s.correctCount || 0), 0);
        return {
          totalSessions: completed.length,
          totalCorrect: totalC,
          totalQuestions: totalQ,
          averageScore: totalQ > 0 ? Math.round((totalC / totalQ) * 100) : 0,
        };
      } catch {
        return {};
      }
    },
    enabled: !!user,
    staleTime: 5 * 60 * 1000,
  });

  async function handleLogout() {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    await logout();
  }

  const initials = user?.name?.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() ?? 'U';
  const isEducator = user?.role === 'educator';

  return (
    <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 0) }]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Profile</Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: Platform.OS === 'web' ? 34 : 100 }}>
        <View style={styles.profileHero}>
          <View style={styles.avatarWrap}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initials}</Text>
            </View>
            <View style={[styles.roleDot, { backgroundColor: isEducator ? Colors.tertiary : Colors.secondary }]} />
          </View>
          <Text style={styles.userName}>{user?.name ?? 'User'}</Text>
          <Text style={styles.userEmail}>{user?.email ?? ''}</Text>
          <View style={[styles.roleBadge, { backgroundColor: isEducator ? Colors.tertiary + '18' : Colors.primary + '18' }]}>
            <Text style={[styles.roleBadgeText, { color: isEducator ? Colors.tertiary : Colors.primary }]}>
              {isEducator ? 'Educator' : 'Student'}
            </Text>
          </View>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Text style={styles.statNum}>{stats?.totalSessions ?? '—'}</Text>
            <Text style={styles.statLbl}>Sessions</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statNum}>{stats?.averageScore != null ? `${stats.averageScore}%` : '—'}</Text>
            <Text style={styles.statLbl}>Avg Score</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statNum}>{stats?.totalCorrect ?? '—'}</Text>
            <Text style={styles.statLbl}>Correct</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statNum}>{stats?.totalQuestions ?? '—'}</Text>
            <Text style={styles.statLbl}>Questions</Text>
          </View>
        </View>

        {MENU_SECTIONS.map((section, si) => (
          <View key={si} style={styles.section}>
            <Text style={styles.sectionTitle}>{section.title}</Text>
            <View style={styles.sectionCard}>
              {section.items.map((item, ii) => (
                <TouchableOpacity
                  key={ii}
                  style={[styles.menuRow, ii < section.items.length - 1 && styles.menuRowBorder]}
                  activeOpacity={0.7}
                  onPress={() => Haptics.selectionAsync()}
                >
                  <View style={[styles.menuIcon, { backgroundColor: item.color + '18' }]}>
                    <Ionicons name={item.icon as any} size={18} color={item.color} />
                  </View>
                  <Text style={styles.menuLabel}>{item.label}</Text>
                  <Ionicons name="chevron-forward" size={16} color={Colors.outlineVariant} />
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ))}

        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout} activeOpacity={0.85}>
          <Ionicons name="log-out-outline" size={18} color={Colors.accentError} />
          <Text style={styles.logoutText}>Sign Out</Text>
        </TouchableOpacity>

        <Text style={styles.version}>ExamsValley v1.0.0</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.surfaceBackground },
  header: {
    paddingHorizontal: 16, paddingVertical: 14,
    backgroundColor: Colors.surface, borderBottomWidth: 1, borderBottomColor: Colors.borderSubtle,
  },
  headerTitle: { fontSize: 22, fontFamily: 'Lexend_700Bold', color: Colors.textPrimary },
  profileHero: { alignItems: 'center', paddingVertical: 28, paddingHorizontal: 16 },
  avatarWrap: { position: 'relative', marginBottom: 14 },
  avatar: {
    width: 80, height: 80, borderRadius: 40, backgroundColor: Colors.primary,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: Colors.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 5,
  },
  avatarText: { fontSize: 28, fontFamily: 'Lexend_700Bold', color: Colors.onPrimary },
  roleDot: {
    position: 'absolute', bottom: 2, right: 2, width: 16, height: 16,
    borderRadius: 8, borderWidth: 2, borderColor: Colors.surfaceCard,
  },
  userName: { fontSize: 22, fontFamily: 'Lexend_700Bold', color: Colors.textPrimary, marginBottom: 4 },
  userEmail: { fontSize: 14, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary, marginBottom: 10 },
  roleBadge: { paddingHorizontal: 14, paddingVertical: 5, borderRadius: Colors.radiusFull },
  roleBadgeText: { fontSize: 13, fontFamily: 'SourceSans3_600SemiBold' },
  statsRow: {
    flexDirection: 'row', backgroundColor: Colors.surfaceCard,
    marginHorizontal: 16, borderRadius: Colors.radiusLg, padding: 16,
    borderWidth: 1, borderColor: Colors.borderSubtle, marginBottom: 20,
  },
  statItem: { flex: 1, alignItems: 'center', gap: 4 },
  statNum: { fontSize: 20, fontFamily: 'Lexend_700Bold', color: Colors.textPrimary },
  statLbl: { fontSize: 11, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  statDivider: { width: 1, backgroundColor: Colors.borderSubtle, marginVertical: 4 },
  section: { marginHorizontal: 16, marginBottom: 16 },
  sectionTitle: {
    fontSize: 12, fontFamily: 'SourceSans3_600SemiBold', color: Colors.textSecondary,
    letterSpacing: 0.5, textTransform: 'uppercase', marginBottom: 8,
  },
  sectionCard: {
    backgroundColor: Colors.surfaceCard, borderRadius: Colors.radiusLg,
    borderWidth: 1, borderColor: Colors.borderSubtle, overflow: 'hidden',
  },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  menuRowBorder: { borderBottomWidth: 1, borderBottomColor: Colors.borderSubtle },
  menuIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  menuLabel: { flex: 1, fontSize: 15, fontFamily: 'SourceSans3_400Regular', color: Colors.textPrimary },
  logoutBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    marginHorizontal: 16, marginBottom: 12, padding: 14,
    borderRadius: Colors.radiusLg, backgroundColor: Colors.errorContainer,
    borderWidth: 1, borderColor: Colors.accentError + '30',
  },
  logoutText: { fontSize: 15, fontFamily: 'SourceSans3_600SemiBold', color: Colors.accentError },
  version: {
    textAlign: 'center', fontSize: 12, fontFamily: 'SourceSans3_400Regular',
    color: Colors.outlineVariant, marginBottom: 12,
  },
});
