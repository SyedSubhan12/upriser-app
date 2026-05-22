import React, { useState, useMemo } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView,
  TextInput, Alert, ActivityIndicator, Modal, Switch
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AdminScreen } from '@/components/admin/AdminScreen';
import { api } from '@/lib/api';
import { Colors } from '@/constants/colors';

interface Subject {
  id: string;
  boardId: string;
  qualId: string;
  name: string;
  code: string;
  slug: string;
  isActive: boolean;
}

interface Board { id: string; displayName: string; }
interface Qualification { id: string; boardId: string; displayName: string; }

export default function SubjectsAdmin() {
  const qc = useQueryClient();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [search, setSearch] = useState('');
  
  // Filters
  const [selectedBoardId, setSelectedBoardId] = useState<string>('all');
  const [selectedQualId, setSelectedQualId] = useState<string>('all');

  // Form State
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [boardId, setBoardId] = useState('');
  const [qualId, setQualId] = useState('');
  const [isActive, setIsActive] = useState(true);

  const { data: boards } = useQuery<Board[]>({
    queryKey: ['admin', 'boards'],
    queryFn: () => api.get('/api/curriculum/boards'),
  });

  const { data: allQualifications } = useQuery<Qualification[]>({
    queryKey: ['admin', 'qualifications', 'all'],
    queryFn: () => api.get('/api/admin/qualifications'),
  });

  const { data: subjectsData, isLoading, error, refetch } = useQuery<{data: Subject[], total: number}>({
    queryKey: ['admin', 'subjects', selectedBoardId, selectedQualId, search],
    queryFn: () => {
      let url = '/api/admin/subjects?page=1&pageSize=100';
      if (selectedBoardId !== 'all') url += `&boardId=${selectedBoardId}`;
      if (selectedQualId !== 'all') url += `&qualId=${selectedQualId}`;
      if (search) url += `&search=${search}`;
      return api.get(url);
    },
  });

  const subjects = subjectsData?.data || [];

  const filteredQualsForFilter = useMemo(() => {
    if (selectedBoardId === 'all') return allQualifications || [];
    return (allQualifications || []).filter(q => q.boardId === selectedBoardId);
  }, [selectedBoardId, allQualifications]);

  const filteredQualsForForm = useMemo(() => {
    if (!boardId) return [];
    return (allQualifications || []).filter(q => q.boardId === boardId);
  }, [boardId, allQualifications]);

  const upsertMutation = useMutation({
    mutationFn: (data: any) => {
      if (editingSubject) return api.patch(`/api/admin/subjects/${editingSubject.id}`, data);
      return api.post('/api/admin/subjects', data);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin'] });
      setIsModalOpen(false);
      resetForm();
      Alert.alert('Success', `Subject ${editingSubject ? 'updated' : 'created'} successfully.`);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/admin/subjects/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin'] });
      Alert.alert('Success', 'Subject deleted.');
    },
  });

  function resetForm() {
    setName('');
    setCode('');
    setBoardId('');
    setQualId('');
    setIsActive(true);
    setEditingSubject(null);
  }

  function handleEdit(sub: Subject) {
    setEditingSubject(sub);
    setName(sub.name);
    setCode(sub.code || '');
    setBoardId(sub.boardId);
    setQualId(sub.qualId);
    setIsActive(sub.isActive);
    setIsModalOpen(true);
  }

  function handleSubmit() {
    if (!name || !boardId || !qualId) return Alert.alert('Error', 'Name, Board and Qualification are required');
    upsertMutation.mutate({
      subjectName: name,
      subjectCode: code,
      boardId,
      qualId,
      isActive,
      slug: name.toLowerCase().replace(/ /g, '-').replace(/[^\w-]/g, ''),
      sortKey: name.toLowerCase(),
    });
  }

  return (
    <AdminScreen
      title="Subjects"
      subtitle="Manage curriculum subjects"
      isLoading={isLoading}
      error={error}
      onRefresh={refetch}
    >
      <View style={styles.searchBar}>
        <Ionicons name="search" size={18} color={Colors.outline} />
        <TextInput 
          value={search} 
          onChangeText={setSearch} 
          placeholder="Search subjects..." 
          style={styles.searchInput}
          placeholderTextColor={Colors.outlineVariant}
        />
      </View>

      <View style={styles.filters}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
          <TouchableOpacity 
            style={[styles.filterChip, selectedBoardId === 'all' && styles.filterChipActive]}
            onPress={() => { setSelectedBoardId('all'); setSelectedQualId('all'); }}
          >
            <Text style={[styles.filterText, selectedBoardId === 'all' && styles.filterTextActive]}>All Boards</Text>
          </TouchableOpacity>
          {boards?.map(b => (
            <TouchableOpacity 
              key={b.id}
              style={[styles.filterChip, selectedBoardId === b.id && styles.filterChipActive]}
              onPress={() => { setSelectedBoardId(b.id); setSelectedQualId('all'); }}
            >
              <Text style={[styles.filterText, selectedBoardId === b.id && styles.filterTextActive]}>{b.displayName}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.filterScroll, { marginTop: 8 }]}>
          <TouchableOpacity 
            style={[styles.filterChip, selectedQualId === 'all' && styles.filterChipActive]}
            onPress={() => setSelectedQualId('all')}
          >
            <Text style={[styles.filterText, selectedQualId === 'all' && styles.filterTextActive]}>All Quals</Text>
          </TouchableOpacity>
          {filteredQualsForFilter?.map(q => (
            <TouchableOpacity 
              key={q.id}
              style={[styles.filterChip, selectedQualId === q.id && styles.filterChipActive]}
              onPress={() => setSelectedQualId(q.id)}
            >
              <Text style={[styles.filterText, selectedQualId === q.id && styles.filterTextActive]}>{q.displayName}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <TouchableOpacity style={styles.addBtn} onPress={() => { resetForm(); setIsModalOpen(true); }}>
        <Ionicons name="add" size={20} color={Colors.onPrimary} />
        <Text style={styles.addBtnText}>Add Subject</Text>
      </TouchableOpacity>

      <View style={styles.list}>
        {subjects.map((sub) => (
          <View key={sub.id} style={styles.card}>
            <View style={styles.cardInfo}>
              <Text style={styles.subName}>{sub.name}</Text>
              <Text style={styles.subMeta}>
                {sub.code ? `${sub.code} • ` : ''}
                {allQualifications?.find(q => q.id === sub.qualId)?.displayName} • 
                {boards?.find(b => b.id === sub.boardId)?.displayName}
              </Text>
              {!sub.isActive && <Text style={styles.inactiveLbl}>Inactive</Text>}
            </View>
            <View style={styles.cardActions}>
              <TouchableOpacity onPress={() => handleEdit(sub)} style={styles.actionBtn}>
                <Ionicons name="create-outline" size={18} color={Colors.primary} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => {
                Alert.alert('Delete', 'Delete this subject?', [
                  { text: 'Cancel' },
                  { text: 'Delete', style: 'destructive', onPress: () => deleteMutation.mutate(sub.id) }
                ]);
              }} style={styles.actionBtn}>
                <Ionicons name="trash-outline" size={18} color={Colors.error} />
              </TouchableOpacity>
            </View>
          </View>
        ))}
      </View>

      <Modal visible={isModalOpen} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editingSubject ? 'Edit' : 'New'} Subject</Text>
              <TouchableOpacity onPress={() => setIsModalOpen(false)}>
                <Ionicons name="close" size={24} color={Colors.onSurfaceVariant} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.form}>
              <Text style={styles.label}>SUBJECT NAME</Text>
              <TextInput value={name} onChangeText={setName} style={styles.input} placeholder="e.g. Mathematics" />

              <Text style={styles.label}>SUBJECT CODE (OPTIONAL)</Text>
              <TextInput value={code} onChangeText={setCode} style={styles.input} placeholder="e.g. 0580" />

              <Text style={styles.label}>EXAM BOARD</Text>
              <View style={styles.boardGrid}>
                {boards?.map(b => (
                  <TouchableOpacity 
                    key={b.id} 
                    style={[styles.chip, boardId === b.id && styles.chipActive]} 
                    onPress={() => { setBoardId(b.id); setQualId(''); }}
                  >
                    <Text style={[styles.chipText, boardId === b.id && styles.chipTextActive]}>{b.displayName}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              {boardId ? (
                <>
                  <Text style={styles.label}>QUALIFICATION</Text>
                  <View style={styles.boardGrid}>
                    {filteredQualsForForm.map(q => (
                      <TouchableOpacity 
                        key={q.id} 
                        style={[styles.chip, qualId === q.id && styles.chipActive]} 
                        onPress={() => setQualId(q.id)}
                      >
                        <Text style={[styles.chipText, qualId === q.id && styles.chipTextActive]}>{q.displayName}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </>
              ) : null}

              <View style={styles.switchRow}>
                <Text style={styles.label}>ACTIVE STATUS</Text>
                <Switch value={isActive} onValueChange={setIsActive} />
              </View>

              <TouchableOpacity style={styles.submitBtn} onPress={handleSubmit}>
                <Text style={styles.submitBtnText}>{editingSubject ? 'Update' : 'Create'} Subject</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </AdminScreen>
  );
}

const styles = StyleSheet.create({
  searchBar: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.surface, marginHorizontal: 16, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderColor: Colors.borderSubtle, marginBottom: 12 },
  searchInput: { flex: 1, height: 44, fontSize: 14, fontFamily: 'SourceSans3_400Regular', color: Colors.onSurface },
  filters: { marginBottom: 16 },
  filterScroll: { paddingHorizontal: 16, gap: 8 },
  filterChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.borderSubtle },
  filterChipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  filterText: { fontSize: 12, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurfaceVariant },
  filterTextActive: { color: Colors.onPrimary },
  addBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: Colors.primary, marginHorizontal: 16, padding: 12, borderRadius: 12, marginBottom: 16 },
  addBtnText: { color: Colors.onPrimary, fontFamily: 'Lexend_600SemiBold', fontSize: 14 },
  list: { paddingHorizontal: 16, gap: 10, paddingBottom: 40 },
  card: { flexDirection: 'row', alignItems: 'center', padding: 14, backgroundColor: Colors.surface, borderRadius: 14, borderWidth: 1, borderColor: Colors.borderSubtle },
  cardInfo: { flex: 1 },
  subName: { fontSize: 15, fontFamily: 'Lexend_600SemiBold', color: Colors.onSurface },
  subMeta: { fontSize: 12, fontFamily: 'SourceSans3_400Regular', color: Colors.onSurfaceVariant, marginTop: 2 },
  inactiveLbl: { fontSize: 10, color: Colors.error, fontFamily: 'SourceSans3_600SemiBold', marginTop: 4 },
  cardActions: { flexDirection: 'row', gap: 8 },
  actionBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: Colors.surfaceContainerLow, alignItems: 'center', justifyContent: 'center' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: Colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: 40, maxHeight: '90%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderBottomColor: Colors.borderSubtle },
  modalTitle: { fontSize: 18, fontFamily: 'Lexend_700Bold', color: Colors.onSurface },
  form: { padding: 20 },
  label: { fontSize: 11, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurfaceVariant, letterSpacing: 1, marginBottom: 8 },
  input: { borderWidth: 1, borderColor: Colors.borderSubtle, borderRadius: 10, padding: 10, fontSize: 14, color: Colors.onSurface, backgroundColor: Colors.surfaceContainerLow, marginBottom: 16 },
  boardGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 16 },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: Colors.borderSubtle, backgroundColor: Colors.surfaceContainerLow },
  chipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { fontSize: 12, fontFamily: 'SourceSans3_400Regular', color: Colors.onSurfaceVariant },
  chipTextActive: { color: Colors.onPrimary, fontFamily: 'SourceSans3_600SemiBold' },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  submitBtn: { backgroundColor: Colors.primary, padding: 14, borderRadius: 10, alignItems: 'center' },
  submitBtnText: { color: Colors.onPrimary, fontFamily: 'Lexend_600SemiBold', fontSize: 15 },
});
