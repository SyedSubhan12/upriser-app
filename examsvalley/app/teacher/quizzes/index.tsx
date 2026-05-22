import React, { useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, Alert, ScrollView
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, Quiz } from '@/lib/api';
import { Colors } from '@/constants/colors';
import { useAuth } from '@/context/AuthContext';

export default function TeacherQuizzesScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const qc = useQueryClient();
  const [filter, setFilter] = useState<'all' | 'active' | 'draft'>('all');

  const { data: quizzes = [], isLoading, refetch } = useQuery<Quiz[]>({
    queryKey: ['teacher-quizzes', user?.id],
    queryFn: () => api.get<Quiz[]>('/api/teacher/quizzes'),
    enabled: !!user,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/teacher/quizzes/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['teacher-quizzes'] });
      Alert.alert('Deleted', 'Quiz has been removed.');
    },
    onError: (e: any) => Alert.alert('Error', e?.message || 'Failed to delete quiz'),
  });

  const filteredQuizzes = quizzes.filter(q => {
    if (filter === 'active') return q.isActive;
    if (filter === 'draft') return !q.isActive;
    return true;
  });

  function handleDelete(quiz: Quiz) {
    Alert.alert(
      'Delete Quiz',
      `Are you sure you want to delete "${quiz.title}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => deleteMutation.mutate(quiz.id) }
      ]
    );
  }

  const renderItem = ({ item }: { item: Quiz }) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.badgeRow}>
          <View style={[styles.statusBadge, { backgroundColor: item.isActive ? Colors.success + '15' : Colors.outlineVariant + '15' }]}>
            <View style={[styles.statusDot, { backgroundColor: item.isActive ? Colors.success : Colors.outlineVariant }]} />
            <Text style={[styles.statusText, { color: item.isActive ? Colors.success : Colors.onSurfaceVariant }]}>
              {item.isActive ? 'Active' : 'Draft'}
            </Text>
          </View>
          
          {item.status && (
            <View style={[styles.statusBadge, { 
              backgroundColor: item.status === 'approved' ? Colors.primary + '15' : 
                               item.status === 'pending' ? Colors.accentWarning + '15' : 
                               Colors.error + '15' 
            }]}>
              <Text style={[styles.statusText, { 
                color: item.status === 'approved' ? Colors.primary : 
                       item.status === 'pending' ? Colors.accentWarning : 
                       Colors.error 
              }]}>
                {item.status}
              </Text>
            </View>
          )}
        </View>
        <TouchableOpacity onPress={() => handleDelete(item)} style={styles.deleteBtn}>
          <Ionicons name="trash-outline" size={18} color={Colors.error} />
        </TouchableOpacity>
      </View>

      <Text style={styles.quizTitle}>{item.title}</Text>
      <Text style={styles.quizDesc} numberOfLines={2}>{item.description || 'No description provided'}</Text>
      
      <View style={styles.cardFooter}>
        <View style={styles.metaRow}>
          <View style={styles.metaItem}>
            <Ionicons name="list-outline" size={14} color={Colors.onSurfaceVariant} />
            <Text style={styles.metaText}>{item.questionCount ?? 0} Qs</Text>
          </View>
          <View style={styles.metaItem}>
            <Ionicons name="time-outline" size={14} color={Colors.onSurfaceVariant} />
            <Text style={styles.metaText}>{item.duration ? `${item.duration}m` : 'Un-timed'}</Text>
          </View>
        </View>
        
        <TouchableOpacity 
          style={styles.editBtn}
          onPress={() => router.push(`/teacher/quizzes/${item.id}`)}
        >
          <Text style={styles.editBtnText}>Edit</Text>
          <Ionicons name="chevron-forward" size={14} color={Colors.primary} />
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.headerAction}>
          <Ionicons name="arrow-back" size={24} color={Colors.onSurface} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My Quizzes</Text>
        <TouchableOpacity onPress={() => router.push('/teacher/quizzes/new')} style={styles.headerAction}>
          <Ionicons name="add" size={26} color={Colors.primary} />
        </TouchableOpacity>
      </View>

      <View style={styles.filterContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
          {(['all', 'active', 'draft'] as const).map(f => (
            <TouchableOpacity 
              key={f} 
              onPress={() => setFilter(f)}
              style={[styles.filterChip, filter === f && styles.filterChipActive]}
            >
              <Text style={[styles.filterText, filter === f && styles.filterTextActive]}>
                {f.charAt(0).toUpperCase() + f.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {isLoading ? (
        <View style={styles.center}><ActivityIndicator color={Colors.primary} /></View>
      ) : (
        <FlatList
          data={filteredQuizzes}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.empty}>
              <View style={styles.emptyIconBox}>
                <Ionicons name="layers-outline" size={48} color={Colors.outlineVariant} />
              </View>
              <Text style={styles.emptyText}>No quizzes found matching filters.</Text>
              <TouchableOpacity style={styles.emptyAddBtn} onPress={() => router.push('/teacher/quizzes/new')}>
                <Text style={styles.emptyAddBtnText}>Create Your First Quiz</Text>
              </TouchableOpacity>
            </View>
          }
          onRefresh={refetch}
          refreshing={isLoading}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.surfaceBackground },
  header: { 
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', 
    paddingHorizontal: 8, height: 60, backgroundColor: Colors.surface,
    borderBottomWidth: 1, borderBottomColor: Colors.borderSubtle 
  },
  headerAction: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontFamily: 'Lexend_700Bold', color: Colors.onSurface },
  
  filterContainer: { backgroundColor: Colors.surface, paddingVertical: 12 },
  filterScroll: { paddingHorizontal: 16, gap: 10 },
  filterChip: { 
    paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, 
    backgroundColor: Colors.surfaceContainerLow, borderWidth: 1, borderColor: Colors.borderSubtle 
  },
  filterChipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  filterText: { fontSize: 13, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurfaceVariant },
  filterTextActive: { color: Colors.onPrimary },

  list: { padding: 16, paddingBottom: 100 },
  card: { 
    backgroundColor: Colors.surface, borderRadius: 20, padding: 16, marginBottom: 16, 
    borderWidth: 1, borderColor: Colors.borderSubtle,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 8, elevation: 2
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  statusBadge: { 
    flexDirection: 'row', alignItems: 'center', gap: 6, 
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 
  },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { fontSize: 10, fontFamily: 'SourceSans3_700Bold', textTransform: 'uppercase', letterSpacing: 0.5 },
  badgeRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  deleteBtn: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.errorContainer + '20' },
  
  quizTitle: { fontSize: 18, fontFamily: 'Lexend_600SemiBold', color: Colors.onSurface, marginBottom: 6 },
  quizDesc: { fontSize: 14, fontFamily: 'SourceSans3_400Regular', color: Colors.onSurfaceVariant, marginBottom: 16, lineHeight: 20 },
  
  cardFooter: { 
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', 
    paddingTop: 12, borderTopWidth: 1, borderTopColor: Colors.surfaceContainer 
  },
  metaRow: { flexDirection: 'row', gap: 12 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 12, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurfaceVariant },
  
  editBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  editBtnText: { fontSize: 14, fontFamily: 'SourceSans3_700Bold', color: Colors.primary },

  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  empty: { alignItems: 'center', marginTop: 60, paddingHorizontal: 40 },
  emptyIconBox: { width: 80, height: 80, borderRadius: 40, backgroundColor: Colors.surfaceContainer, alignItems: 'center', justifyContent: 'center', marginBottom: 20 },
  emptyText: { fontSize: 15, fontFamily: 'SourceSans3_400Regular', color: Colors.onSurfaceVariant, textAlign: 'center', marginBottom: 24 },
  emptyAddBtn: { backgroundColor: Colors.primary, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 12 },
  emptyAddBtnText: { color: Colors.onPrimary, fontFamily: 'Lexend_600SemiBold', fontSize: 14 },
});
