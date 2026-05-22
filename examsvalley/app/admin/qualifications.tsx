import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView,
  TextInput, Alert, ActivityIndicator, Modal, Switch
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AdminScreen } from '@/components/admin/AdminScreen';
import { api } from '@/lib/api';
import { Colors } from '@/constants/colors';

interface Qualification {
  id: string;
  boardId: string;
  qualKey: string;
  displayName: string;
  hasBranching: boolean;
  sortOrder: number;
}

interface Board {
  id: string;
  displayName: string;
  boardKey: string;
}

export default function QualificationsAdmin() {
  const qc = useQueryClient();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingQual, setEditingQual] = useState<Qualification | null>(null);
  const [selectedBoardId, setSelectedBoardId] = useState<string>('all');

  // Form State
  const [displayName, setDisplayName] = useState('');
  const [qualKey, setQualKey] = useState('');
  const [boardId, setBoardId] = useState('');
  const [hasBranching, setHasBranching] = useState(false);
  const [sortOrder, setSortOrder] = useState('0');

  const { data: boards } = useQuery<Board[]>({
    queryKey: ['admin', 'boards'],
    queryFn: () => api.get('/api/curriculum/boards'),
  });

  const { data: qualifications, isLoading, error, refetch } = useQuery<Qualification[]>({
    queryKey: ['admin', 'qualifications', selectedBoardId],
    queryFn: () => api.get(`/api/admin/qualifications${selectedBoardId !== 'all' ? `?boardId=${selectedBoardId}` : ''}`),
  });

  const upsertMutation = useMutation({
    mutationFn: (data: any) => {
      if (editingQual) {
        return api.patch(`/api/admin/qualifications/${editingQual.id}`, data);
      }
      return api.post('/api/admin/qualifications', data);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin'] });
      setIsModalOpen(false);
      resetForm();
      Alert.alert('Success', `Qualification ${editingQual ? 'updated' : 'created'} successfully.`);
    },
    onError: (e: any) => Alert.alert('Error', e?.message || 'Action failed'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/admin/qualifications/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin'] });
      Alert.alert('Success', 'Qualification deleted.');
    },
  });

  function resetForm() {
    setDisplayName('');
    setQualKey('');
    setBoardId('');
    setHasBranching(false);
    setSortOrder('0');
    setEditingQual(null);
  }

  function handleEdit(qual: Qualification) {
    setEditingQual(qual);
    setDisplayName(qual.displayName);
    setQualKey(qual.qualKey);
    setBoardId(qual.boardId);
    setHasBranching(qual.hasBranching);
    setSortOrder(qual.sortOrder.toString());
    setIsModalOpen(true);
  }

  function handleDelete(id: string) {
    Alert.alert('Confirm Delete', 'Are you sure? This will delete all associated subjects and resources.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteMutation.mutate(id) },
    ]);
  }

  function handleSubmit() {
    if (!displayName || !qualKey || !boardId) {
      return Alert.alert('Validation', 'Please fill in all required fields.');
    }
    upsertMutation.mutate({
      displayName,
      qualKey,
      boardId,
      hasBranching,
      sortOrder: parseInt(sortOrder, 10) || 0,
    });
  }

  return (
    <AdminScreen
      title="Qualifications"
      subtitle="Manage curriculum levels"
      isLoading={isLoading}
      error={error}
      onRefresh={refetch}
    >
      <View style={styles.filterBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
          <TouchableOpacity 
            style={[styles.filterChip, selectedBoardId === 'all' && styles.filterChipActive]}
            onPress={() => setSelectedBoardId('all')}
          >
            <Text style={[styles.filterText, selectedBoardId === 'all' && styles.filterTextActive]}>All Boards</Text>
          </TouchableOpacity>
          {boards?.map(b => (
            <TouchableOpacity 
              key={b.id}
              style={[styles.filterChip, selectedBoardId === b.id && styles.filterChipActive]}
              onPress={() => setSelectedBoardId(b.id)}
            >
              <Text style={[styles.filterText, selectedBoardId === b.id && styles.filterTextActive]}>{b.displayName}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <TouchableOpacity style={styles.addBtn} onPress={() => { resetForm(); setIsModalOpen(true); }}>
        <Ionicons name="add" size={20} color={Colors.onPrimary} />
        <Text style={styles.addBtnText}>Add Qualification</Text>
      </TouchableOpacity>

      <View style={styles.list}>
        {qualifications?.map((qual) => (
          <View key={qual.id} style={styles.card}>
            <View style={styles.cardInfo}>
              <Text style={styles.qualName}>{qual.displayName}</Text>
              <Text style={styles.qualKey}>{qual.qualKey} • {boards?.find(b => b.id === qual.boardId)?.displayName}</Text>
              {qual.hasBranching && (
                <View style={styles.branchBadge}>
                  <Text style={styles.branchText}>Has Branching</Text>
                </View>
              )}
            </View>
            <View style={styles.cardActions}>
              <TouchableOpacity onPress={() => handleEdit(qual)} style={styles.actionBtn}>
                <Ionicons name="create-outline" size={20} color={Colors.primary} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => handleDelete(qual.id)} style={styles.actionBtn}>
                <Ionicons name="trash-outline" size={20} color={Colors.error} />
              </TouchableOpacity>
            </View>
          </View>
        ))}
      </View>

      <Modal visible={isModalOpen} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editingQual ? 'Edit' : 'New'} Qualification</Text>
              <TouchableOpacity onPress={() => setIsModalOpen(false)}>
                <Ionicons name="close" size={24} color={Colors.onSurfaceVariant} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.form}>
              <Text style={styles.label}>DISPLAY NAME</Text>
              <TextInput 
                value={displayName} 
                onChangeText={setDisplayName} 
                style={styles.input} 
                placeholder="e.g. IGCSE" 
              />

              <Text style={styles.label}>QUALIFICATION KEY</Text>
              <TextInput 
                value={qualKey} 
                onChangeText={setQualKey} 
                style={styles.input} 
                placeholder="e.g. igcse" 
                autoCapitalize="none"
              />

              <Text style={styles.label}>EXAM BOARD</Text>
              <View style={styles.boardGrid}>
                {boards?.map(b => (
                  <TouchableOpacity 
                    key={b.id}
                    style={[styles.boardOption, boardId === b.id && styles.boardOptionActive]}
                    onPress={() => setBoardId(b.id)}
                  >
                    <Text style={[styles.boardOptionText, boardId === b.id && styles.boardOptionTextActive]}>
                      {b.displayName}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={styles.switchRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>HAS BRANCHING</Text>
                  <Text style={styles.hint}>Does this use Current/Legacy syllabuses?</Text>
                </View>
                <Switch value={hasBranching} onValueChange={setHasBranching} />
              </View>

              <Text style={styles.label}>SORT ORDER</Text>
              <TextInput 
                value={sortOrder} 
                onChangeText={setSortOrder} 
                style={styles.input} 
                keyboardType="numeric"
              />

              <TouchableOpacity 
                style={[styles.submitBtn, upsertMutation.isPending && { opacity: 0.7 }]} 
                onPress={handleSubmit}
                disabled={upsertMutation.isPending}
              >
                {upsertMutation.isPending ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.submitBtnText}>{editingQual ? 'Update' : 'Create'} Qualification</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </AdminScreen>
  );
}

const styles = StyleSheet.create({
  filterBar: { marginBottom: 16 },
  filterScroll: { paddingHorizontal: 16, gap: 8 },
  filterChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.borderSubtle },
  filterChipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  filterText: { fontSize: 13, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurfaceVariant },
  filterTextActive: { color: Colors.onPrimary },
  addBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: Colors.primary, marginHorizontal: 16, padding: 14, borderRadius: 12, marginBottom: 20 },
  addBtnText: { color: Colors.onPrimary, fontFamily: 'Lexend_600SemiBold', fontSize: 15 },
  list: { paddingHorizontal: 16, gap: 12, paddingBottom: 40 },
  card: { flexDirection: 'row', alignItems: 'center', padding: 16, backgroundColor: Colors.surface, borderRadius: 16, borderWidth: 1, borderColor: Colors.borderSubtle },
  cardInfo: { flex: 1 },
  qualName: { fontSize: 16, fontFamily: 'Lexend_600SemiBold', color: Colors.onSurface },
  qualKey: { fontSize: 13, fontFamily: 'SourceSans3_400Regular', color: Colors.onSurfaceVariant, marginTop: 2 },
  branchBadge: { backgroundColor: Colors.tertiary + '15', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, alignSelf: 'flex-start', marginTop: 8 },
  branchText: { fontSize: 10, fontFamily: 'SourceSans3_600SemiBold', color: Colors.tertiary },
  cardActions: { flexDirection: 'row', gap: 12 },
  actionBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.surfaceContainerLow, alignItems: 'center', justifyContent: 'center' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: Colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: 40, maxHeight: '90%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderBottomColor: Colors.borderSubtle },
  modalTitle: { fontSize: 18, fontFamily: 'Lexend_700Bold', color: Colors.onSurface },
  form: { padding: 20 },
  label: { fontSize: 11, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurfaceVariant, letterSpacing: 1, marginBottom: 8 },
  hint: { fontSize: 12, fontFamily: 'SourceSans3_400Regular', color: Colors.outline, marginTop: -4, marginBottom: 8 },
  input: { borderWidth: 1, borderColor: Colors.borderSubtle, borderRadius: 10, padding: 12, fontSize: 15, color: Colors.onSurface, backgroundColor: Colors.surfaceContainerLow, marginBottom: 20 },
  boardGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 },
  boardOption: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: Colors.borderSubtle, backgroundColor: Colors.surfaceContainerLow },
  boardOptionActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  boardOptionText: { fontSize: 13, fontFamily: 'SourceSans3_400Regular', color: Colors.onSurfaceVariant },
  boardOptionTextActive: { color: Colors.onPrimary, fontFamily: 'SourceSans3_600SemiBold' },
  switchRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 24 },
  submitBtn: { backgroundColor: Colors.primary, padding: 16, borderRadius: 12, alignItems: 'center', marginTop: 10 },
  submitBtnText: { color: Colors.onPrimary, fontFamily: 'Lexend_600SemiBold', fontSize: 16 },
});
