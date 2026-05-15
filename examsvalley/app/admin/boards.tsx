import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, Modal, TextInput, Switch } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AdminScreen } from '@/components/admin/AdminScreen';
import { api } from '@/lib/api';
import { Colors } from '@/constants/colors';

interface AdminBoard {
  id: string;
  name?: string;
  displayName?: string;
  shortName?: string;
  code?: string;
  description?: string;
  isActive?: boolean;
  isEnabled?: boolean;
}

interface BoardForm {
  name: string;
  code: string;
  description: string;
  isEnabled: boolean;
}

const empty: BoardForm = { name: '', code: '', description: '', isEnabled: true };

export default function AdminBoardsScreen() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<AdminBoard | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<BoardForm>(empty);

  const { data, isLoading, error, refetch } = useQuery<AdminBoard[]>({
    queryKey: ['admin', 'boards'],
    queryFn: () => api.get<AdminBoard[]>('/api/admin/boards'),
  });

  const createMutation = useMutation({
    mutationFn: (body: BoardForm) => api.post<AdminBoard>('/api/admin/boards', body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin', 'boards'] }); closeModal(); },
    onError: (e: any) => Alert.alert('Create failed', e?.message || 'Try again'),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<BoardForm> }) =>
      api.patch<AdminBoard>(`/api/admin/boards/${id}`, body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin', 'boards'] }); closeModal(); },
    onError: (e: any) => Alert.alert('Update failed', e?.message || 'Try again'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/admin/boards/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'boards'] }),
    onError: (e: any) => Alert.alert('Disable failed', e?.message || 'Try again'),
  });

  function openEdit(b: AdminBoard) {
    setEditing(b);
    setForm({
      name: b.name || b.displayName || '',
      code: b.code || b.shortName || '',
      description: b.description || '',
      isEnabled: b.isEnabled ?? b.isActive ?? true,
    });
  }
  function openCreate() { setCreating(true); setForm(empty); }
  function closeModal() { setEditing(null); setCreating(false); setForm(empty); }
  function save() {
    if (!form.name.trim()) return Alert.alert('Validation', 'Name is required');
    if (!form.code.trim()) return Alert.alert('Validation', 'Code is required');
    if (editing) updateMutation.mutate({ id: editing.id, body: form });
    else createMutation.mutate(form);
  }
  function confirmDelete(b: AdminBoard) {
    Alert.alert('Disable board', `Disable ${b.name || b.displayName}? Students won't see it.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Disable', style: 'destructive', onPress: () => deleteMutation.mutate(b.id) },
    ]);
  }

  return (
    <AdminScreen
      title="Boards"
      subtitle={data ? `${data.length} total` : undefined}
      isLoading={isLoading}
      error={error}
      onRefresh={refetch}
      rightAction={{ label: 'New', icon: 'add', onPress: openCreate }}
    >
      {data?.length === 0 ? (
        <View style={styles.emptyBox}>
          <Ionicons name="library-outline" size={36} color={Colors.onSurfaceVariant} />
          <Text style={styles.emptyText}>No boards yet — create one.</Text>
        </View>
      ) : (
        data?.map((b) => {
          const enabled = b.isEnabled ?? b.isActive ?? true;
          return (
            <View key={b.id} style={styles.card}>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{b.name || b.displayName}</Text>
                <Text style={styles.code}>{b.code || b.shortName}</Text>
                {b.description ? <Text style={styles.desc} numberOfLines={2}>{b.description}</Text> : null}
                <View style={[styles.badge, { backgroundColor: enabled ? Colors.secondaryContainer : Colors.errorContainer }]}>
                  <Text style={styles.badgeText}>{enabled ? 'Active' : 'Disabled'}</Text>
                </View>
              </View>
              <View style={{ gap: 6 }}>
                <TouchableOpacity onPress={() => openEdit(b)} style={styles.actionIcon}>
                  <Ionicons name="create-outline" size={18} color={Colors.primary} />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => confirmDelete(b)} style={styles.actionIcon}>
                  <Ionicons name="trash-outline" size={18} color={Colors.error} />
                </TouchableOpacity>
              </View>
            </View>
          );
        })
      )}

      <Modal visible={!!editing || creating} transparent animationType="slide" onRequestClose={closeModal}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editing ? 'Edit board' : 'New board'}</Text>
              <TouchableOpacity onPress={closeModal}><Ionicons name="close" size={22} color={Colors.onSurface} /></TouchableOpacity>
            </View>

            <Text style={styles.fieldLabel}>Name *</Text>
            <TextInput value={form.name} onChangeText={(v) => setForm({ ...form, name: v })} style={styles.field} />

            <Text style={styles.fieldLabel}>Code *</Text>
            <TextInput value={form.code} onChangeText={(v) => setForm({ ...form, code: v })} style={styles.field} autoCapitalize="characters" />

            <Text style={styles.fieldLabel}>Description</Text>
            <TextInput
              value={form.description}
              onChangeText={(v) => setForm({ ...form, description: v })}
              style={[styles.field, { minHeight: 70, textAlignVertical: 'top' }]}
              multiline
            />

            <View style={styles.switchRow}>
              <Text style={styles.fieldLabel}>Enabled</Text>
              <Switch value={form.isEnabled} onValueChange={(v) => setForm({ ...form, isEnabled: v })} />
            </View>

            <TouchableOpacity
              style={[styles.saveBtn, (createMutation.isPending || updateMutation.isPending) && { opacity: 0.6 }]}
              disabled={createMutation.isPending || updateMutation.isPending}
              onPress={save}
            >
              <Text style={styles.saveBtnText}>
                {createMutation.isPending || updateMutation.isPending ? 'Saving…' : 'Save'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </AdminScreen>
  );
}

const styles = StyleSheet.create({
  emptyBox: { alignItems: 'center', padding: 32, gap: 10 },
  emptyText: { color: Colors.onSurfaceVariant, fontFamily: 'SourceSans3_400Regular' },
  card: {
    flexDirection: 'row', gap: 12, padding: 14, marginBottom: 10,
    backgroundColor: Colors.surface, borderRadius: 14, borderWidth: 1, borderColor: Colors.borderSubtle,
  },
  name: { fontSize: 14, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurface },
  code: { fontSize: 11, fontFamily: 'SourceSans3_600SemiBold', color: Colors.primary, marginTop: 2 },
  desc: { fontSize: 12, fontFamily: 'SourceSans3_400Regular', color: Colors.onSurfaceVariant, marginTop: 4 },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, alignSelf: 'flex-start', marginTop: 8 },
  badgeText: { fontSize: 10, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurface },
  actionIcon: {
    width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center',
    backgroundColor: Colors.surfaceContainer,
  },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: Colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 32 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  modalTitle: { fontSize: 18, fontFamily: 'Lexend_700Bold', color: Colors.onSurface },
  fieldLabel: { fontSize: 12, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurfaceVariant, marginBottom: 6 },
  field: {
    borderWidth: 1, borderColor: Colors.borderSubtle, borderRadius: 10, padding: 12,
    color: Colors.onSurface, fontFamily: 'SourceSans3_400Regular', fontSize: 14, marginBottom: 12,
  },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
  saveBtn: { backgroundColor: Colors.primary, padding: 14, borderRadius: 12, alignItems: 'center' },
  saveBtnText: { color: Colors.onPrimary, fontFamily: 'SourceSans3_600SemiBold', fontSize: 15 },
});
