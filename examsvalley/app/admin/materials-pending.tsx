import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, Modal, TextInput, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AdminScreen } from '@/components/admin/AdminScreen';
import { api } from '@/lib/api';
import { Colors } from '@/constants/colors';

interface AdminMaterial {
  id: string;
  title: string;
  type?: string;
  uploaderName?: string;
  subject?: string;
  board?: string;
  status?: string;
  createdAt?: string;
  fileUrl?: string;
  videoUrl?: string;
}
interface MaterialsResponse {
  data: AdminMaterial[];
  pagination: { page: number; pageSize: number; total: number };
}

const STATUS_FILTERS: Array<{ key: 'PENDING' | 'APPROVED' | 'REJECTED' | 'ALL'; label: string }> = [
  { key: 'PENDING', label: 'Pending' },
  { key: 'APPROVED', label: 'Approved' },
  { key: 'REJECTED', label: 'Rejected' },
  { key: 'ALL', label: 'All' },
];

export default function PendingMaterialsScreen() {
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<'PENDING' | 'APPROVED' | 'REJECTED' | 'ALL'>('PENDING');
  const [rejecting, setRejecting] = useState<AdminMaterial | null>(null);
  const [reason, setReason] = useState('');
  const [pendingIds, setPendingIds] = useState<Set<string>>(new Set());

  const params = new URLSearchParams();
  params.set('status', statusFilter);
  params.set('page', '1');
  params.set('pageSize', '50');

  const { data, isLoading, error, refetch } = useQuery<MaterialsResponse>({
    queryKey: ['admin', 'materials', statusFilter],
    queryFn: () => api.get<MaterialsResponse>(`/api/admin/materials?${params.toString()}`),
  });

  function trackId(id: string, on: boolean) {
    setPendingIds((prev) => {
      const next = new Set(prev);
      if (on) next.add(id); else next.delete(id);
      return next;
    });
  }

  const approveMutation = useMutation({
    mutationFn: (id: string) => api.post(`/api/admin/materials/${id}/approve`, {}),
    onMutate: (id) => trackId(id, true),
    onSettled: (_d, _e, id) => trackId(id, false),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'materials'] }),
    onError: (e: any) => Alert.alert('Approve failed', e?.message || 'Try again'),
  });

  const rejectMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      api.post(`/api/admin/materials/${id}/reject`, { reason }),
    onMutate: (vars) => trackId(vars.id, true),
    onSettled: (_d, _e, vars) => trackId(vars.id, false),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'materials'] });
      setRejecting(null);
      setReason('');
    },
    onError: (e: any) => Alert.alert('Reject failed', e?.message || 'Try again'),
  });

  return (
    <AdminScreen
      title="Material approvals"
      subtitle={data ? `${data.pagination.total} ${statusFilter.toLowerCase()}` : undefined}
      isLoading={isLoading}
      error={error}
      onRefresh={refetch}
    >
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {STATUS_FILTERS.map((f) => (
            <TouchableOpacity
              key={f.key}
              onPress={() => setStatusFilter(f.key)}
              style={[styles.chip, statusFilter === f.key && styles.chipActive]}
            >
              <Text style={[styles.chipText, statusFilter === f.key && styles.chipTextActive]}>{f.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      {data?.data.length === 0 ? (
        <View style={styles.emptyBox}>
          <Ionicons name="document-outline" size={36} color={Colors.onSurfaceVariant} />
          <Text style={styles.emptyText}>No materials in this category.</Text>
        </View>
      ) : (
        data?.data.map((m) => (
          <View key={m.id} style={styles.card}>
            <View style={styles.iconWrap}>
              <Ionicons name={iconForType(m.type)} size={20} color={Colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.title} numberOfLines={2}>{m.title}</Text>
              <Text style={styles.meta} numberOfLines={1}>
                {[m.uploaderName, m.subject, m.board].filter(Boolean).join(' · ') || '—'}
              </Text>
              <View style={styles.metaRow}>
                <View style={[styles.badge, statusBadgeColor(m.status)]}>
                  <Text style={styles.badgeText}>{m.status || 'unknown'}</Text>
                </View>
                {m.createdAt ? (
                  <Text style={styles.metaText}>{new Date(m.createdAt).toLocaleDateString()}</Text>
                ) : null}
              </View>

              {((m.status || '').toLowerCase() === 'pending' || !m.status) && (
                <View style={styles.actions}>
                  <TouchableOpacity
                    style={[styles.btn, styles.rejectBtn]}
                    onPress={() => setRejecting(m)}
                    disabled={pendingIds.has(m.id)}
                  >
                    <Text style={[styles.btnText, { color: Colors.onErrorContainer }]}>Reject</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.btn, styles.approveBtn]}
                    onPress={() => approveMutation.mutate(m.id)}
                    disabled={pendingIds.has(m.id)}
                  >
                    <Text style={[styles.btnText, { color: Colors.onPrimary }]}>
                      {pendingIds.has(m.id) ? 'Working…' : 'Approve'}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </View>
        ))
      )}

      <Modal visible={!!rejecting} transparent animationType="slide" onRequestClose={() => setRejecting(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Reject material?</Text>
            <Text style={styles.modalSub} numberOfLines={2}>{rejecting?.title}</Text>
            <TextInput
              value={reason}
              onChangeText={setReason}
              placeholder="Reason (optional)"
              placeholderTextColor={Colors.onSurfaceVariant}
              multiline
              style={styles.field}
            />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity style={[styles.btn, { flex: 1, backgroundColor: Colors.surfaceContainer }]} onPress={() => setRejecting(null)}>
                <Text style={[styles.btnText, { color: Colors.onSurface }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btn, styles.rejectBtn, { flex: 1 }]}
                disabled={!!(rejecting && pendingIds.has(rejecting.id))}
                onPress={() => rejecting && rejectMutation.mutate({ id: rejecting.id, reason })}
              >
                <Text style={[styles.btnText, { color: Colors.onErrorContainer }]}>
                  {rejecting && pendingIds.has(rejecting.id) ? 'Rejecting…' : 'Confirm reject'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </AdminScreen>
  );
}

function iconForType(type?: string): keyof typeof Ionicons.glyphMap {
  if (type === 'video') return 'play-circle-outline';
  if (type === 'notes') return 'document-text-outline';
  if (type === 'past_paper' || type === 'paper') return 'reader-outline';
  return 'document-outline';
}

function statusBadgeColor(status?: string) {
  const s = (status || '').toLowerCase();
  if (s === 'approved') return { backgroundColor: Colors.secondaryContainer };
  if (s === 'rejected') return { backgroundColor: Colors.errorContainer };
  return { backgroundColor: Colors.surfaceContainer };
}

const styles = StyleSheet.create({
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: Colors.surfaceContainer },
  chipActive: { backgroundColor: Colors.primary },
  chipText: { fontSize: 12, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurfaceVariant },
  chipTextActive: { color: Colors.onPrimary },
  emptyBox: { alignItems: 'center', padding: 32, gap: 10 },
  emptyText: { color: Colors.onSurfaceVariant, fontFamily: 'SourceSans3_400Regular' },
  card: {
    flexDirection: 'row', gap: 12, padding: 14, marginBottom: 10,
    backgroundColor: Colors.surface, borderRadius: 14, borderWidth: 1, borderColor: Colors.borderSubtle,
  },
  iconWrap: { width: 40, height: 40, borderRadius: 10, backgroundColor: Colors.primaryFixed, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 14, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurface },
  meta: { fontSize: 12, fontFamily: 'SourceSans3_400Regular', color: Colors.onSurfaceVariant, marginTop: 2 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  metaText: { fontSize: 11, fontFamily: 'SourceSans3_400Regular', color: Colors.onSurfaceVariant },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  badgeText: { fontSize: 10, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurface, textTransform: 'capitalize' },
  actions: { flexDirection: 'row', gap: 8, marginTop: 10 },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 },
  btnText: { fontFamily: 'SourceSans3_600SemiBold', fontSize: 13 },
  approveBtn: { backgroundColor: Colors.primary, flex: 1 },
  rejectBtn: { backgroundColor: Colors.errorContainer, flex: 1 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: Colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 32 },
  modalTitle: { fontSize: 18, fontFamily: 'Lexend_700Bold', color: Colors.onSurface },
  modalSub: { fontSize: 13, fontFamily: 'SourceSans3_400Regular', color: Colors.onSurfaceVariant, marginTop: 4, marginBottom: 12 },
  field: {
    borderWidth: 1, borderColor: Colors.borderSubtle, borderRadius: 10, padding: 12, marginBottom: 16,
    minHeight: 80, textAlignVertical: 'top', color: Colors.onSurface, fontFamily: 'SourceSans3_400Regular', fontSize: 14,
  },
});
