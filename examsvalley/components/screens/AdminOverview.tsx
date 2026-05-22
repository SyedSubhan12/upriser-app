import React from 'react';
import { View, Text, ScrollView, StyleSheet, ActivityIndicator, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { Colors } from '@/constants/colors';

interface AdminOverviewStats {
  totalStudents?: number;
  totalTeachers?: number;
  totalAdmins?: number;
  pendingTeachers?: number;
  pendingMaterials?: number;
  totalMaterials?: number;
  totalBoards?: number;
  pendingTutors?: number;
}

interface SystemEvent {
  id: string;
  type: string;
  message: string;
  createdAt: string;
}

interface OverviewResponse {
  stats: AdminOverviewStats;
  recentEvents?: SystemEvent[];
}

export default function AdminOverview() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const firstName = user?.name?.split(' ')[0] ?? 'Admin';

  const { data, isLoading, error, refetch } = useQuery<OverviewResponse>({
    queryKey: ['admin', 'overview'],
    queryFn: () => api.get<OverviewResponse>('/api/admin/overview'),
    retry: 1,
  });
  const s = data?.stats;

  const stats: Array<{ label: string; value: number; icon: keyof typeof Ionicons.glyphMap; color: string }> = [
    { label: 'Students',          value: s?.totalStudents ?? 0,    icon: 'school-outline',        color: Colors.primary },
    { label: 'Teachers',          value: s?.totalTeachers ?? 0,    icon: 'people-outline',        color: Colors.tertiary },
    { label: 'Pending teachers',  value: s?.pendingTeachers ?? 0,  icon: 'hourglass-outline',     color: Colors.error },
    { label: 'Pending tutors',    value: s?.pendingTutors ?? 0,    icon: 'briefcase-outline',     color: Colors.error },
    { label: 'Materials',         value: s?.totalMaterials ?? 0,   icon: 'document-text-outline', color: Colors.secondary },
    { label: 'Pending materials', value: s?.pendingMaterials ?? 0, icon: 'alert-circle-outline',  color: Colors.error },
    { label: 'Boards',            value: s?.totalBoards ?? 0,      icon: 'library-outline',       color: Colors.tertiary },
  ];

  const sections: Array<{ title: string; subtitle: string; icon: keyof typeof Ionicons.glyphMap; route: string; badge?: number }> = [
    { title: 'Users',              subtitle: 'Manage students, teachers, and admins', icon: 'people-outline',        route: '/admin/users' },
    { title: 'Teacher approvals',  subtitle: 'Review and approve new teachers',       icon: 'hourglass-outline',     route: '/admin/teachers-pending', badge: s?.pendingTeachers },
    { title: 'Tutor approvals',    subtitle: 'Review and approve tutor registrations', icon: 'briefcase-outline',     route: '/admin/tutors-pending', badge: s?.pendingTutors },
    { title: 'Material approvals', subtitle: 'Review uploaded materials',             icon: 'document-text-outline', route: '/admin/materials-pending', badge: s?.pendingMaterials },
    { title: 'MCQ review',         subtitle: 'Verify parsed past-paper question cards', icon: 'checkbox-outline',      route: '/admin/mcq-review' },
    { title: 'Content management', subtitle: 'Manage boards, subjects, and topics',   icon: 'library-outline',       route: '/admin/content-management' },
  ];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: Colors.background }}
      contentContainerStyle={{ padding: 20, paddingTop: insets.top + 16, paddingBottom: insets.bottom + 24 }}
    >
      <Text style={styles.greeting}>Hi {firstName},</Text>
      <Text style={styles.title}>Admin overview</Text>

      {isLoading ? (
        <View style={{ paddingVertical: 48, alignItems: 'center' }}>
          <ActivityIndicator color={Colors.primary} />
        </View>
      ) : error ? (
        <TouchableOpacity onPress={() => refetch()} style={styles.errorCard}>
          <Ionicons name="cloud-offline-outline" size={20} color={Colors.onErrorContainer} />
          <Text style={styles.errorText}>Couldn't load admin stats. Tap to retry.</Text>
        </TouchableOpacity>
      ) : (
        <View style={styles.grid}>
          {stats.map((stat) => (
            <View key={stat.label} style={styles.statCard}>
              <View style={[styles.statIcon, { backgroundColor: stat.color + '20' }]}>
                <Ionicons name={stat.icon} size={20} color={stat.color} />
              </View>
              <Text style={styles.statValue}>{stat.value}</Text>
              <Text style={styles.statLabel}>{stat.label}</Text>
            </View>
          ))}
        </View>
      )}

      <Text style={styles.sectionHeader}>User Distribution</Text>
      <View style={styles.chartCard}>
        {[
          { label: 'Students', count: s?.totalStudents ?? 0, color: Colors.primary },
          { label: 'Teachers', count: s?.totalTeachers ?? 0, color: Colors.tertiary },
          { label: 'Admins', count: s?.totalAdmins ?? 0, color: Colors.error },
        ].map((item, index) => {
          const maxCount = Math.max(s?.totalStudents ?? 1, s?.totalTeachers ?? 1, s?.totalAdmins ?? 1);
          const width = (item.count / maxCount) * 100;
          return (
            <View key={index} style={styles.chartRow}>
              <View style={styles.chartLabelContainer}>
                <Text style={styles.chartLabel}>{item.label}</Text>
                <Text style={styles.chartCount}>{item.count}</Text>
              </View>
              <View style={styles.barBg}>
                <View style={[styles.barFill, { width: `${width}%`, backgroundColor: item.color }]} />
              </View>
            </View>
          );
        })}
      </View>

      <Text style={styles.sectionHeader}>Manage</Text>
      <View style={{ gap: 10 }}>
        {sections.map((sec) => (
          <TouchableOpacity key={sec.route} style={styles.sectionCard} onPress={() => router.push(sec.route as any)}>
            <View style={styles.sectionIcon}>
              <Ionicons name={sec.icon} size={20} color={Colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>{sec.title}</Text>
              <Text style={styles.sectionSub}>{sec.subtitle}</Text>
            </View>
            {sec.badge && sec.badge > 0 ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{sec.badge}</Text>
              </View>
            ) : null}
            <Ionicons name="chevron-forward" size={18} color={Colors.onSurfaceVariant} />
          </TouchableOpacity>
        ))}
      </View>

      {data?.recentEvents && data.recentEvents.length > 0 ? (
        <>
          <Text style={styles.sectionHeader}>Recent activity</Text>
          <View style={styles.eventsCard}>
            {data.recentEvents.slice(0, 5).map((e) => (
              <View key={e.id} style={styles.eventRow}>
                <View style={styles.eventDot} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.eventMessage} numberOfLines={2}>{e.message}</Text>
                  <Text style={styles.eventDate}>{new Date(e.createdAt).toLocaleString()}</Text>
                </View>
              </View>
            ))}
          </View>
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  greeting: { fontSize: 14, fontFamily: 'SourceSans3_400Regular', color: Colors.onSurfaceVariant, marginBottom: 4 },
  title: { fontSize: 26, fontFamily: 'Lexend_700Bold', color: Colors.onSurface, marginBottom: 20 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  statCard: {
    flexBasis: '47%', flexGrow: 1, backgroundColor: Colors.surface, borderRadius: 16, padding: 16,
    borderWidth: 1, borderColor: Colors.borderSubtle,
  },
  statIcon: {
    width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginBottom: 12,
  },
  statValue: { fontSize: 24, fontFamily: 'Lexend_700Bold', color: Colors.onSurface },
  statLabel: { fontSize: 12, fontFamily: 'SourceSans3_400Regular', color: Colors.onSurfaceVariant, marginTop: 2 },
  sectionHeader: {
    fontSize: 13, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurfaceVariant,
    marginTop: 24, marginBottom: 12, textTransform: 'uppercase', letterSpacing: 0.6,
  },
  sectionCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14,
    backgroundColor: Colors.surface, borderRadius: 14, borderWidth: 1, borderColor: Colors.borderSubtle,
  },
  sectionIcon: {
    width: 40, height: 40, borderRadius: 10, backgroundColor: Colors.primaryFixed,
    alignItems: 'center', justifyContent: 'center',
  },
  sectionTitle: { fontSize: 15, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurface },
  sectionSub: { fontSize: 12, fontFamily: 'SourceSans3_400Regular', color: Colors.onSurfaceVariant, marginTop: 2 },
  badge: {
    minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6,
    backgroundColor: Colors.error, alignItems: 'center', justifyContent: 'center',
  },
  badgeText: { fontSize: 11, color: Colors.onPrimary, fontFamily: 'SourceSans3_600SemiBold' },
  errorCard: {
    flexDirection: 'row', gap: 10, alignItems: 'center', padding: 14, borderRadius: 12,
    backgroundColor: Colors.errorContainer,
  },
  errorText: { color: Colors.onErrorContainer, fontFamily: 'SourceSans3_400Regular', fontSize: 13 },
  eventsCard: {
    backgroundColor: Colors.surface, borderRadius: 14, borderWidth: 1, borderColor: Colors.borderSubtle,
    padding: 14, gap: 12,
  },
  eventRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  eventDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.primary, marginTop: 6 },
  eventMessage: { fontSize: 13, fontFamily: 'SourceSans3_400Regular', color: Colors.onSurface },
  eventDate: { fontSize: 11, fontFamily: 'SourceSans3_400Regular', color: Colors.onSurfaceVariant, marginTop: 2 },
  chartCard: {
    backgroundColor: Colors.surface, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: Colors.borderSubtle,
    gap: 16,
  },
  chartRow: { gap: 8 },
  chartLabelContainer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  chartLabel: { fontSize: 12, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurfaceVariant },
  chartCount: { fontSize: 12, fontFamily: 'Lexend_600SemiBold', color: Colors.onSurface },
  barBg: { height: 8, backgroundColor: Colors.surfaceContainerLowest, borderRadius: 4, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 4 },
});
