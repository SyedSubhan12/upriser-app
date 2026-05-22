import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { AdminScreen } from '@/components/admin/AdminScreen';
import { api } from '@/lib/api';
import { Colors } from '@/constants/colors';
import { useRouter } from 'expo-router';

interface CurriculumStats {
  totalBoards: number;
  totalQualifications: number;
  totalSubjects: number;
  totalTopics: number;
  totalResources: number;
}

export default function ContentManagementScreen() {
  const router = useRouter();
  const { data: stats, isLoading, error, refetch } = useQuery<CurriculumStats>({
    queryKey: ['admin', 'curriculum-stats'],
    queryFn: () => api.get<CurriculumStats>('/api/admin/curriculum/stats'),
  });

  const managementItems = [
    {
      title: 'Exam Boards',
      description: 'Manage Pearson, Cambridge, and other boards.',
      icon: 'library-outline',
      route: '/admin/boards',
      count: stats?.totalBoards,
      color: Colors.primary,
    },
    {
      title: 'Qualifications',
      description: 'Manage IGCSE, A-Levels, and O-Levels.',
      icon: 'school-outline',
      route: '/admin/qualifications',
      count: stats?.totalQualifications,
      color: Colors.tertiary,
    },
    {
      title: 'Subjects',
      description: 'Manage subject list and descriptions.',
      icon: 'book-outline',
      route: '/admin/subjects',
      count: stats?.totalSubjects,
      color: '#6750A4',
    },
    {
      title: 'Resources & Topics',
      description: 'Overview of all topics and teaching materials.',
      icon: 'document-text-outline',
      route: '/admin/materials-pending', // Or a general materials management screen
      count: stats?.totalTopics,
      color: '#7D5260',
    },
    {
      title: 'Past-paper MCQs',
      description: 'Import parser drafts and verify question-bank cards.',
      icon: 'checkbox-outline',
      route: '/admin/mcq-review',
      count: undefined,
      color: Colors.primary,
    },
  ];

  return (
    <AdminScreen
      title="Content Management"
      subtitle="Curriculum overview"
      isLoading={isLoading}
      error={error}
      onRefresh={refetch}
    >
      <View style={styles.statsGrid}>
        <StatCard label="Boards" value={stats?.totalBoards} icon="grid-outline" />
        <StatCard label="Subjects" value={stats?.totalSubjects} icon="journal-outline" />
        <StatCard label="Topics" value={stats?.totalTopics} icon="list-outline" />
        <StatCard label="Resources" value={stats?.totalResources} icon="document-outline" />
      </View>

      <Text style={styles.sectionHeader}>Manage Entities</Text>
      <View style={styles.list}>
        {managementItems.map((item, index) => (
          <TouchableOpacity
            key={index}
            style={styles.card}
            onPress={() => router.push(item.route as any)}
          >
            <View style={[styles.iconContainer, { backgroundColor: item.color + '20' }]}>
              <Ionicons name={item.icon as any} size={22} color={item.color} />
            </View>
            <View style={styles.cardContent}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>{item.title}</Text>
                {item.count !== undefined && (
                  <View style={styles.countBadge}>
                    <Text style={styles.countText}>{item.count}</Text>
                  </View>
                )}
              </View>
              <Text style={styles.cardDesc}>{item.description}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={Colors.onSurfaceVariant} />
          </TouchableOpacity>
        ))}
      </View>

      <TouchableOpacity style={styles.bulkAction} onPress={() => {}}>
        <Ionicons name="cloud-upload-outline" size={20} color={Colors.onPrimary} />
        <Text style={styles.bulkActionText}>Bulk Import Content</Text>
      </TouchableOpacity>
    </AdminScreen>
  );
}

function StatCard({ label, value, icon }: { label: string; value?: number; icon: string }) {
  return (
    <View style={styles.statCard}>
      <Ionicons name={icon as any} size={18} color={Colors.primary} />
      <Text style={styles.statValue}>{value ?? '-'}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 24,
  },
  statCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: Colors.surface,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    alignItems: 'center',
    gap: 4,
  },
  statValue: {
    fontSize: 20,
    fontFamily: 'Lexend_700Bold',
    color: Colors.onSurface,
    marginTop: 4,
  },
  statLabel: {
    fontSize: 12,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.onSurfaceVariant,
  },
  sectionHeader: {
    fontSize: 13,
    fontFamily: 'SourceSans3_600SemiBold',
    color: Colors.onSurfaceVariant,
    textTransform: 'uppercase',
    marginBottom: 12,
    letterSpacing: 0.5,
  },
  list: {
    gap: 12,
    marginBottom: 24,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: Colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    gap: 14,
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardContent: {
    flex: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  cardTitle: {
    fontSize: 15,
    fontFamily: 'SourceSans3_600SemiBold',
    color: Colors.onSurface,
  },
  countBadge: {
    backgroundColor: Colors.surfaceContainer,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
  },
  countText: {
    fontSize: 10,
    fontFamily: 'Lexend_600SemiBold',
    color: Colors.onSurfaceVariant,
  },
  cardDesc: {
    fontSize: 12,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.onSurfaceVariant,
  },
  bulkAction: {
    backgroundColor: Colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 14,
    gap: 8,
    marginTop: 8,
  },
  bulkActionText: {
    color: Colors.onPrimary,
    fontFamily: 'SourceSans3_600SemiBold',
    fontSize: 15,
  },
});
