import React from 'react';
import { View, Text, ScrollView, StyleSheet, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { Colors } from '@/constants/colors';

interface AdminOverviewStats {
  totalStudents?: number;
  totalTeachers?: number;
  pendingTeachers?: number;
  pendingMaterials?: number;
  totalMaterials?: number;
}

export default function AdminOverview() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const firstName = user?.name?.split(' ')[0] ?? 'Admin';

  const { data, isLoading, error } = useQuery<{ stats: AdminOverviewStats }>({
    queryKey: ['admin', 'overview'],
    queryFn: () => api.get<{ stats: AdminOverviewStats }>('/api/admin/overview'),
    retry: 1,
  });
  const s = data?.stats;

  const stats: Array<{ label: string; value: number; icon: keyof typeof Ionicons.glyphMap; color: string }> = [
    { label: 'Students',         value: s?.totalStudents ?? 0,    icon: 'school-outline',    color: Colors.primary },
    { label: 'Teachers',         value: s?.totalTeachers ?? 0,    icon: 'people-outline',    color: Colors.tertiary },
    { label: 'Pending teachers', value: s?.pendingTeachers ?? 0,  icon: 'hourglass-outline', color: Colors.error },
    { label: 'Materials',        value: s?.totalMaterials ?? 0,   icon: 'document-text-outline', color: Colors.secondary },
    { label: 'Pending materials',value: s?.pendingMaterials ?? 0, icon: 'alert-circle-outline',  color: Colors.error },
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
        <View style={styles.errorCard}>
          <Ionicons name="cloud-offline-outline" size={20} color={Colors.error} />
          <Text style={styles.errorText}>Couldn't load admin stats. Pull to retry.</Text>
        </View>
      ) : (
        <View style={styles.grid}>
          {stats.map((s) => (
            <View key={s.label} style={styles.statCard}>
              <View style={[styles.statIcon, { backgroundColor: s.color + '20' }]}>
                <Ionicons name={s.icon} size={20} color={s.color} />
              </View>
              <Text style={styles.statValue}>{s.value}</Text>
              <Text style={styles.statLabel}>{s.label}</Text>
            </View>
          ))}
        </View>
      )}

      <View style={styles.notice}>
        <Ionicons name="construct-outline" size={18} color={Colors.onSurfaceVariant} />
        <Text style={styles.noticeText}>
          Full admin tools (user management, approvals, content) are coming next.
        </Text>
      </View>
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
  notice: {
    marginTop: 24, flexDirection: 'row', gap: 10, alignItems: 'center',
    backgroundColor: Colors.surface, borderRadius: 12, padding: 14,
    borderWidth: 1, borderColor: Colors.borderSubtle,
  },
  noticeText: { flex: 1, fontSize: 13, fontFamily: 'SourceSans3_400Regular', color: Colors.onSurfaceVariant },
  errorCard: {
    flexDirection: 'row', gap: 10, alignItems: 'center', padding: 14, borderRadius: 12,
    backgroundColor: Colors.errorContainer,
  },
  errorText: { color: Colors.onErrorContainer, fontFamily: 'SourceSans3_400Regular', fontSize: 13 },
});
