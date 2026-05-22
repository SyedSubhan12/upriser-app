import React, { useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, Alert, ScrollView
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, Material } from '@/lib/api';
import { Colors } from '@/constants/colors';
import { useAuth } from '@/context/AuthContext';

export default function TeacherMaterialsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const qc = useQueryClient();
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved'>('all');

  const { data: materials = [], isLoading, refetch } = useQuery<Material[]>({
    queryKey: ['teacher-materials', user?.id],
    queryFn: () => api.get<Material[]>('/api/teacher/materials'),
    enabled: !!user,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/teacher/materials/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['teacher-materials'] });
      Alert.alert('Deleted', 'Material has been removed.');
    },
    onError: (e: any) => Alert.alert('Error', e?.message || 'Failed to delete material'),
  });

  const filteredMaterials = materials.filter(m => {
    if (filter === 'pending') return m.status === 'pending';
    if (filter === 'approved') return m.status === 'approved';
    return true;
  });

  function handleDelete(item: Material) {
    Alert.alert(
      'Delete Material',
      `Are you sure you want to delete "${item.title}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => deleteMutation.mutate(item.id) }
      ]
    );
  }

  const renderItem = ({ item }: { item: Material }) => {
    const isApproved = item.status === 'approved';
    const isPending = item.status === 'pending';
    
    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={[styles.statusBadge, { backgroundColor: isApproved ? Colors.success + '15' : isPending ? Colors.accentWarning + '15' : Colors.errorContainer }]}>
            <Text style={[styles.statusText, { color: isApproved ? Colors.success : isPending ? Colors.accentWarning : Colors.onErrorContainer }]}>
              {item.status || 'Pending'}
            </Text>
          </View>
          <TouchableOpacity onPress={() => handleDelete(item)} style={styles.deleteBtn}>
            <Ionicons name="trash-outline" size={18} color={Colors.error} />
          </TouchableOpacity>
        </View>

        <Text style={styles.title}>{item.title}</Text>
        <Text style={styles.desc} numberOfLines={2}>{item.description || 'No description provided'}</Text>
        
        <View style={styles.cardFooter}>
          <View style={styles.metaRow}>
            <View style={styles.metaItem}>
              <Ionicons name="document-outline" size={14} color={Colors.onSurfaceVariant} />
              <Text style={styles.metaText}>{item.type?.toUpperCase() || 'FILE'}</Text>
            </View>
            <View style={styles.metaItem}>
              <Ionicons name="calendar-outline" size={14} color={Colors.onSurfaceVariant} />
              <Text style={styles.metaText}>
                {item.createdAt ? new Date(item.createdAt).toLocaleDateString() : 'N/A'}
              </Text>
            </View>
          </View>
          
          <TouchableOpacity 
            style={styles.actionBtn}
            onPress={() => Alert.alert('View Material', 'Opening preview...')}
          >
            <Text style={styles.actionBtnText}>Preview</Text>
            <Ionicons name="eye-outline" size={14} color={Colors.secondary} />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.headerAction}>
          <Ionicons name="arrow-back" size={24} color={Colors.onSurface} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My Materials</Text>
        <TouchableOpacity onPress={() => router.push('/teacher/materials/new')} style={styles.headerAction}>
          <Ionicons name="cloud-upload-outline" size={26} color={Colors.secondary} />
        </TouchableOpacity>
      </View>

      <View style={styles.filterContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
          {(['all', 'pending', 'approved'] as const).map(f => (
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
          data={filteredMaterials}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.empty}>
              <View style={[styles.emptyIconBox, { backgroundColor: Colors.secondary + '15' }]}>
                <Ionicons name="folder-open-outline" size={48} color={Colors.secondary} />
              </View>
              <Text style={styles.emptyText}>No materials found.</Text>
              <TouchableOpacity style={[styles.emptyAddBtn, { backgroundColor: Colors.secondary }]} onPress={() => router.push('/teacher/materials/new')}>
                <Text style={styles.emptyAddBtnText}>Upload Material</Text>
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
  filterChipActive: { backgroundColor: Colors.secondary, borderColor: Colors.secondary },
  filterText: { fontSize: 13, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurfaceVariant },
  filterTextActive: { color: Colors.onSecondary },

  list: { padding: 16, paddingBottom: 100 },
  card: { 
    backgroundColor: Colors.surface, borderRadius: 20, padding: 16, marginBottom: 16, 
    borderWidth: 1, borderColor: Colors.borderSubtle,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 8, elevation: 2
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  statusText: { fontSize: 11, fontFamily: 'SourceSans3_700Bold', textTransform: 'uppercase', letterSpacing: 0.5 },
  deleteBtn: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.errorContainer + '20' },
  
  title: { fontSize: 18, fontFamily: 'Lexend_600SemiBold', color: Colors.onSurface, marginBottom: 6 },
  desc: { fontSize: 14, fontFamily: 'SourceSans3_400Regular', color: Colors.onSurfaceVariant, marginBottom: 16, lineHeight: 20 },
  
  cardFooter: { 
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', 
    paddingTop: 12, borderTopWidth: 1, borderTopColor: Colors.surfaceContainer 
  },
  metaRow: { flexDirection: 'row', gap: 12 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 12, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurfaceVariant },
  
  actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  actionBtnText: { fontSize: 14, fontFamily: 'SourceSans3_700Bold', color: Colors.secondary },

  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  empty: { alignItems: 'center', marginTop: 60, paddingHorizontal: 40 },
  emptyIconBox: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center', marginBottom: 20 },
  emptyText: { fontSize: 15, fontFamily: 'SourceSans3_400Regular', color: Colors.onSurfaceVariant, textAlign: 'center', marginBottom: 24 },
  emptyAddBtn: { paddingHorizontal: 20, paddingVertical: 12, borderRadius: 12 },
  emptyAddBtnText: { color: Colors.onSecondary, fontFamily: 'Lexend_600SemiBold', fontSize: 14 },
});
