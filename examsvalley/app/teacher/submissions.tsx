import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Colors } from '@/constants/colors';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function SubmissionsScreen() {
  const insets = useSafeAreaInsets();
  
  const { data: submissions = [], isLoading } = useQuery<any[]>({
    queryKey: ['teacher-submissions'],
    queryFn: () => api.get<any[]>('/api/teacher/submissions'),
  });

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Student Submissions</Text>
      </View>

      {isLoading ? (
        <ActivityIndicator color={Colors.primary} style={{ marginTop: 40 }} />
      ) : submissions.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="clipboard-outline" size={48} color={Colors.outlineVariant} />
          <Text style={styles.emptyText}>No submissions to grade yet.</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {submissions.map((sub) => (
            <TouchableOpacity key={sub.id} style={styles.card}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{sub.studentName?.[0]}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.studentName}>{sub.studentName}</Text>
                <Text style={styles.assignmentTitle}>{sub.assignmentTitle}</Text>
                <Text style={styles.meta}>Submitted {new Date(sub.submittedAt).toLocaleDateString()}</Text>
              </View>
              <View style={styles.statusBadge}>
                <Text style={styles.statusText}>{sub.status}</Text>
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { padding: 16, borderBottomWidth: 1, borderBottomColor: Colors.borderSubtle },
  headerTitle: { fontSize: 20, fontFamily: 'Lexend_700Bold', color: Colors.onSurface },
  list: { padding: 16 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, backgroundColor: Colors.surface, borderRadius: 16, borderWidth: 1, borderColor: Colors.borderSubtle, marginBottom: 12 },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.secondaryContainer, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 16, fontFamily: 'Lexend_700Bold', color: Colors.onSecondaryContainer },
  studentName: { fontSize: 15, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurface },
  assignmentTitle: { fontSize: 13, fontFamily: 'SourceSans3_400Regular', color: Colors.onSurfaceVariant },
  meta: { fontSize: 11, fontFamily: 'SourceSans3_400Regular', color: Colors.outline, marginTop: 4 },
  statusBadge: { backgroundColor: Colors.surfaceContainer, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  statusText: { fontSize: 10, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurfaceVariant, textTransform: 'capitalize' },
  empty: { alignItems: 'center', marginTop: 80, gap: 12 },
  emptyText: { color: Colors.onSurfaceVariant, fontFamily: 'SourceSans3_400Regular' },
});
