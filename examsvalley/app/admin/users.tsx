import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, Alert, Modal, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AdminScreen } from '@/components/admin/AdminScreen';
import { api } from '@/lib/api';
import { Colors } from '@/constants/colors';

type UserStatus = 'ACTIVE' | 'INACTIVE';
interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: 'student' | 'teacher' | 'admin';
  status?: UserStatus;
  avatar?: string;
  createdAt?: string;
  lastLoginAt?: string;
}
interface UsersResponse {
  data: AdminUser[];
  pagination: { page: number; pageSize: number; total: number };
}

const ROLE_FILTERS: Array<{ key: '' | 'student' | 'teacher' | 'admin'; label: string }> = [
  { key: '', label: 'All' },
  { key: 'student', label: 'Students' },
  { key: 'teacher', label: 'Teachers' },
  { key: 'admin', label: 'Admins' },
];

export default function AdminUsersScreen() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'' | 'student' | 'teacher' | 'admin'>('');
  const [editing, setEditing] = useState<AdminUser | null>(null);

  const params = new URLSearchParams();
  if (search) params.set('q', search);
  if (roleFilter) params.set('role', roleFilter);
  params.set('page', '1');
  params.set('pageSize', '50');

  const { data, isLoading, error, refetch } = useQuery<UsersResponse>({
    queryKey: ['admin', 'users', search, roleFilter],
    queryFn: () => api.get<UsersResponse>(`/api/admin/users?${params.toString()}`),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<AdminUser> }) =>
      api.patch<AdminUser>(`/api/admin/users/${id}`, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'users'] });
      setEditing(null);
    },
    onError: (e: any) => Alert.alert('Update failed', e?.message || 'Try again'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/admin/users/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'users'] }),
    onError: (e: any) => Alert.alert('Delete failed', e?.message || 'Try again'),
  });

  function confirmDelete(u: AdminUser) {
    Alert.alert('Suspend user', `Suspend ${u.name}? They won't be able to log in.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Suspend', style: 'destructive', onPress: () => deleteMutation.mutate(u.id) },
    ]);
  }

  return (
    <AdminScreen
      title="Users"
      subtitle={data ? `${data.pagination.total} total` : undefined}
      isLoading={isLoading}
      error={error}
      onRefresh={refetch}
    >
      <View style={styles.searchRow}>
        <Ionicons name="search" size={18} color={Colors.onSurfaceVariant} />
        <TextInput
          placeholder="Search by name or email"
          placeholderTextColor={Colors.onSurfaceVariant}
          value={search}
          onChangeText={setSearch}
          style={styles.searchInput}
        />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {ROLE_FILTERS.map((f) => (
            <TouchableOpacity
              key={f.key}
              onPress={() => setRoleFilter(f.key)}
              style={[styles.chip, roleFilter === f.key && styles.chipActive]}
            >
              <Text style={[styles.chipText, roleFilter === f.key && styles.chipTextActive]}>{f.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      {data?.data.length === 0 ? (
        <Text style={styles.empty}>No users match those filters.</Text>
      ) : (
        data?.data.map((u) => (
          <View key={u.id} style={styles.card}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{u.name?.[0]?.toUpperCase() ?? '?'}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name} numberOfLines={1}>{u.name}</Text>
              <Text style={styles.email} numberOfLines={1}>{u.email}</Text>
              <View style={styles.badgeRow}>
                <View style={[styles.badge, badgeColor(u.role)]}>
                  <Text style={styles.badgeText}>{u.role}</Text>
                </View>
                {u.status ? (
                  <View style={[styles.badge, { backgroundColor: Colors.surfaceContainer }]}>
                    <Text style={[styles.badgeText, { color: Colors.onSurfaceVariant }]}>{u.status.toLowerCase()}</Text>
                  </View>
                ) : null}
              </View>
            </View>
            <View style={{ gap: 6 }}>
              <TouchableOpacity onPress={() => setEditing(u)} style={styles.actionIcon}>
                <Ionicons name="create-outline" size={18} color={Colors.primary} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => confirmDelete(u)} style={styles.actionIcon}>
                <Ionicons name="trash-outline" size={18} color={Colors.error} />
              </TouchableOpacity>
            </View>
          </View>
        ))
      )}

      <EditUserModal
        user={editing}
        onClose={() => setEditing(null)}
        onSave={(body) => editing && updateMutation.mutate({ id: editing.id, body })}
        saving={updateMutation.isPending}
      />
    </AdminScreen>
  );
}

function badgeColor(role: string) {
  if (role === 'admin') return { backgroundColor: Colors.errorContainer };
  if (role === 'teacher') return { backgroundColor: Colors.tertiaryContainer };
  return { backgroundColor: Colors.primaryFixed };
}

function EditUserModal({
  user, onClose, onSave, saving,
}: {
  user: AdminUser | null;
  onClose: () => void;
  onSave: (body: Partial<AdminUser>) => void;
  saving: boolean;
}) {
  if (!user) return null;
  return (
    <Modal visible animationType="slide" transparent onRequestClose={onClose}>
      <EditUserForm key={user.id} user={user} onClose={onClose} onSave={onSave} saving={saving} />
    </Modal>
  );
}

function EditUserForm({
  user, onClose, onSave, saving,
}: {
  user: AdminUser;
  onClose: () => void;
  onSave: (body: Partial<AdminUser>) => void;
  saving: boolean;
}) {
  const [name, setName] = useState(user.name);
  const [role, setRole] = useState<AdminUser['role']>(user.role);
  const [status, setStatus] = useState<UserStatus>(user.status ?? 'ACTIVE');

  return (
    <View style={styles.modalBackdrop}>
      <View style={styles.modalCard}>
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle}>Edit user</Text>
          <TouchableOpacity onPress={onClose}><Ionicons name="close" size={22} color={Colors.onSurface} /></TouchableOpacity>
        </View>

        <Text style={styles.fieldLabel}>Name</Text>
        <TextInput value={name} onChangeText={setName} style={styles.field} placeholderTextColor={Colors.onSurfaceVariant} />

        <Text style={styles.fieldLabel}>Role</Text>
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
          {(['student', 'teacher', 'admin'] as const).map((r) => (
            <TouchableOpacity
              key={r}
              onPress={() => setRole(r)}
              style={[styles.chip, role === r && styles.chipActive]}
            >
              <Text style={[styles.chipText, role === r && styles.chipTextActive]}>{r}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.fieldLabel}>Status</Text>
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
          {(['ACTIVE', 'INACTIVE'] as const).map((s) => (
            <TouchableOpacity
              key={s}
              onPress={() => setStatus(s)}
              style={[styles.chip, status === s && styles.chipActive]}
            >
              <Text style={[styles.chipText, status === s && styles.chipTextActive]}>{s.toLowerCase()}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity
          disabled={saving}
          onPress={() => onSave({ name, role, status })}
          style={[styles.saveBtn, saving && { opacity: 0.6 }]}
        >
          <Text style={styles.saveBtnText}>{saving ? 'Saving…' : 'Save changes'}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  searchRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 10,
    backgroundColor: Colors.surfaceContainer, borderRadius: 12, marginBottom: 12,
  },
  searchInput: { flex: 1, color: Colors.onSurface, fontFamily: 'SourceSans3_400Regular', fontSize: 14, padding: 0 },
  chip: {
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: Colors.surfaceContainer,
  },
  chipActive: { backgroundColor: Colors.primary },
  chipText: { fontSize: 12, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurfaceVariant, textTransform: 'capitalize' },
  chipTextActive: { color: Colors.onPrimary },
  empty: { textAlign: 'center', color: Colors.onSurfaceVariant, marginTop: 24, fontFamily: 'SourceSans3_400Regular' },
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, marginBottom: 8,
    backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.borderSubtle, borderRadius: 12,
  },
  avatar: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.primaryFixed,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { fontFamily: 'Lexend_700Bold', color: Colors.onPrimaryFixed, fontSize: 16 },
  name: { fontSize: 14, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurface },
  email: { fontSize: 12, fontFamily: 'SourceSans3_400Regular', color: Colors.onSurfaceVariant, marginTop: 2 },
  badgeRow: { flexDirection: 'row', gap: 6, marginTop: 6, flexWrap: 'wrap' },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  badgeText: { fontSize: 10, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onPrimaryFixed, textTransform: 'capitalize' },
  actionIcon: {
    width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center',
    backgroundColor: Colors.surfaceContainer,
  },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalCard: {
    backgroundColor: Colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 20, paddingBottom: 32,
  },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  modalTitle: { fontSize: 18, fontFamily: 'Lexend_700Bold', color: Colors.onSurface },
  fieldLabel: { fontSize: 12, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurfaceVariant, marginBottom: 6 },
  field: {
    borderWidth: 1, borderColor: Colors.borderSubtle, borderRadius: 10, padding: 12,
    color: Colors.onSurface, fontFamily: 'SourceSans3_400Regular', fontSize: 14, marginBottom: 12,
  },
  saveBtn: { backgroundColor: Colors.primary, padding: 14, borderRadius: 12, alignItems: 'center' },
  saveBtnText: { color: Colors.onPrimary, fontFamily: 'SourceSans3_600SemiBold', fontSize: 15 },
});
