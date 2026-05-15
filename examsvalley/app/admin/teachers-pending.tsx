import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, Modal, TextInput } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AdminScreen } from '@/components/admin/AdminScreen';
import { api } from '@/lib/api';
import { Colors } from '@/constants/colors';

interface PendingTeacher {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  isEmailVerified?: boolean;
  createdAt?: string;
}
interface PendingResponse { data: PendingTeacher[]; total: number }

export default function PendingTeachersScreen() {
  const qc = useQueryClient();
  const [rejecting, setRejecting] = useState<PendingTeacher | null>(null);
  const [reason, setReason] = useState('');

  const { data, isLoading, error, refetch } = useQuery<PendingResponse>({
    queryKey: ['admin', 'teachers', 'pending'],
    queryFn: () => api.get<PendingResponse>('/api/admin/teachers/pending'),
  });

  const [pendingIds, setPendingIds] = useState<Set<string>>(new Set());
  function trackId(id: string, on: boolean) {
    setPendingIds((prev) => {
      const next = new Set(prev);
      if (on) next.add(id); else next.delete(id);
      return next;
    });
  }

  const approveMutation = useMutation({
    mutationFn: (id: string) => api.post(`/api/admin/teachers/${id}/approve`, {}),
    onMutate: (id) => trackId(id, true),
    onSettled: (_d, _e, id) => trackId(id, false),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin'] }),
    onError: (e: any) => Alert.alert('Approve failed', e?.message || 'Try again'),
  });

  const rejectMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      api.post(`/api/admin/teachers/${id}/reject`, { reason }),
    onMutate: (vars) => trackId(vars.id, true),
    onSettled: (_d, _e, vars) => trackId(vars.id, false),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin'] });
      setRejecting(null);
      setReason('');
    },
    onError: (e: any) => Alert.alert('Reject failed', e?.message || 'Try again'),
  });

  return (
    <AdminScreen
      title="Teacher approvals"
      subtitle={data ? `${data.total} pending` : undefined}
      isLoading={isLoading}
      error={error}
      onRefresh={refetch}
    >
      {data?.data.length === 0 ? (
        <View style={styles.emptyBox}>
          <Ionicons name="checkmark-circle-outline" size={36} color={Colors.secondary} />
          <Text style={styles.emptyText}>All caught up — no pending teachers.</Text>
        </View>
      ) : (
        data?.data.map((t) => (
          <View key={t.id} style={styles.card}>
            <View style={styles.row}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{t.name?.[0]?.toUpperCase() ?? '?'}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{t.name}</Text>
                <Text style={styles.email}>{t.email}</Text>
                <View style={styles.metaRow}>
                  <Ionicons
                    name={t.isEmailVerified ? 'checkmark-circle' : 'alert-circle'}
                    size={14}
                    color={t.isEmailVerified ? Colors.secondary : Colors.error}
                  />
                  <Text style={styles.metaText}>
                    {t.isEmailVerified ? 'Email verified' : 'Email not verified'}
                  </Text>
                  {t.createdAt ? (
                    <Text style={styles.metaText}>· {new Date(t.createdAt).toLocaleDateString()}</Text>
                  ) : null}
                </View>
              </View>
            </View>

            <View style={styles.actions}>
              <TouchableOpacity
                style={[styles.btn, styles.rejectBtn]}
                onPress={() => setRejecting(t)}
                disabled={pendingIds.has(t.id)}
              >
                <Ionicons name="close" size={16} color={Colors.onErrorContainer} />
                <Text style={[styles.btnText, { color: Colors.onErrorContainer }]}>Reject</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btn, styles.approveBtn]}
                onPress={() => approveMutation.mutate(t.id)}
                disabled={pendingIds.has(t.id)}
              >
                <Ionicons name="checkmark" size={16} color={Colors.onPrimary} />
                <Text style={[styles.btnText, { color: Colors.onPrimary }]}>
                  {pendingIds.has(t.id) ? 'Working…' : 'Approve'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        ))
      )}

      <Modal visible={!!rejecting} transparent animationType="slide" onRequestClose={() => setRejecting(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Reject {rejecting?.name}?</Text>
            <Text style={styles.modalSub}>Optional reason — sent to the teacher.</Text>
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

const styles = StyleSheet.create({
  emptyBox: { alignItems: 'center', padding: 32, gap: 10 },
  emptyText: { color: Colors.onSurfaceVariant, fontFamily: 'SourceSans3_400Regular' },
  card: { padding: 14, marginBottom: 10, backgroundColor: Colors.surface, borderRadius: 14, borderWidth: 1, borderColor: Colors.borderSubtle },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: Colors.tertiaryContainer, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: 'Lexend_700Bold', color: Colors.onTertiary, fontSize: 18 },
  name: { fontSize: 14, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurface },
  email: { fontSize: 12, fontFamily: 'SourceSans3_400Regular', color: Colors.onSurfaceVariant, marginTop: 2 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 },
  metaText: { fontSize: 11, fontFamily: 'SourceSans3_400Regular', color: Colors.onSurfaceVariant },
  actions: { flexDirection: 'row', gap: 8, marginTop: 12 },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10 },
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
