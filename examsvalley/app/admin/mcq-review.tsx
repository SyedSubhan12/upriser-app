import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AdminScreen } from '@/components/admin/AdminScreen';
import { api } from '@/lib/api';
import { Colors } from '@/constants/colors';

interface ImportBatch {
  subjectId: string;
  year: number;
  session: string;
  paper: number;
  variant: number;
  qpFileId: string;
  importedQuestions: number;
  verifiedQuestions: number;
  hasAnswerKey: boolean;
}

interface ImportsResponse {
  batches: ImportBatch[];
}

interface ReviewQuestion {
  id: string;
  questionText: string;
  options: { label: string; text: string }[];
  correctOptionIndex: number;
  questionNumber?: number;
  year?: number;
  session?: string;
  paper?: number;
  variant?: number;
  parseStatus?: string;
  parseWarnings?: string[];
}

interface QuestionsResponse {
  questions: ReviewQuestion[];
  total: number;
}

export default function McqReviewScreen() {
  const qc = useQueryClient();
  const [workingIds, setWorkingIds] = useState<Set<string>>(new Set());

  const imports = useQuery<ImportsResponse>({
    queryKey: ['admin', 'mcq-imports'],
    queryFn: () => api.get<ImportsResponse>('/api/admin/mcq/imports'),
  });

  const pending = useQuery<QuestionsResponse>({
    queryKey: ['admin', 'mcq-review', 'pending'],
    queryFn: () => api.get<QuestionsResponse>('/api/mcq/questions?source=extracted&isVerified=false&limit=100'),
  });

  function track(id: string, on: boolean) {
    setWorkingIds((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  const importMutation = useMutation({
    mutationFn: (batch: ImportBatch) => api.post('/api/admin/mcq/import-past-paper', batch),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin'] }),
    onError: (e: any) => Alert.alert('Import failed', e?.message || 'Try again'),
  });

  const verifyMutation = useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'verify' | 'reject' }) =>
      api.patch(`/api/admin/mcq/questions/${id}/verify`, { action }),
    onMutate: ({ id }) => track(id, true),
    onSettled: (_d, _e, vars) => track(vars.id, false),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin'] }),
    onError: (e: any) => Alert.alert('Review failed', e?.message || 'Try again'),
  });

  const loading = imports.isLoading || pending.isLoading;
  const error = imports.error || pending.error;

  return (
    <AdminScreen
      title="MCQ Review"
      subtitle={pending.data ? `${pending.data.total} draft questions waiting` : 'Question paper parser'}
      isLoading={loading}
      error={error}
      onRefresh={() => {
        imports.refetch();
        pending.refetch();
      }}
    >
      <Text style={styles.sectionHeader}>Past-paper imports</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.importScroller}>
        <View style={styles.importRow}>
          {imports.data?.batches.slice(0, 20).map((batch) => {
            const key = `${batch.subjectId}-${batch.year}-${batch.session}-${batch.paper}-${batch.variant}`;
            const importing = importMutation.isPending && importMutation.variables?.qpFileId === batch.qpFileId;
            return (
              <View key={key} style={styles.batchCard}>
                <View style={styles.batchIcon}>
                  <Ionicons name="reader-outline" size={18} color={Colors.primary} />
                </View>
                <Text style={styles.batchTitle}>{batch.year} {batch.session}</Text>
                <Text style={styles.batchMeta}>P{batch.paper}{batch.variant} - {batch.importedQuestions} parsed</Text>
                <View style={styles.batchBadges}>
                  <Badge label={`${batch.verifiedQuestions} verified`} tone="neutral" />
                  <Badge label={batch.hasAnswerKey ? 'MS ready' : 'No MS'} tone={batch.hasAnswerKey ? 'good' : 'warn'} />
                </View>
                <TouchableOpacity
                  style={styles.importBtn}
                  disabled={importing}
                  onPress={() => importMutation.mutate(batch)}
                >
                  <Ionicons name="sync-outline" size={14} color={Colors.onPrimary} />
                  <Text style={styles.importBtnText}>{importing ? 'Importing' : 'Import'}</Text>
                </TouchableOpacity>
              </View>
            );
          })}
        </View>
      </ScrollView>

      <Text style={styles.sectionHeader}>Draft questions</Text>
      {pending.data?.questions.length === 0 ? (
        <View style={styles.emptyBox}>
          <Ionicons name="checkmark-circle-outline" size={34} color={Colors.primary} />
          <Text style={styles.emptyText}>No parser drafts waiting for review.</Text>
        </View>
      ) : (
        pending.data?.questions.map((q) => {
          const busy = workingIds.has(q.id);
          return (
            <View key={q.id} style={styles.questionCard}>
              <View style={styles.questionHeader}>
                <Text style={styles.questionNumber}>Question {q.questionNumber || '-'}</Text>
                <Badge label={q.parseStatus || 'draft'} tone={q.parseWarnings?.length ? 'warn' : 'good'} />
              </View>
              <Text style={styles.paperMeta}>
                {[q.session, q.year, q.paper ? `Paper ${q.paper}` : null, q.variant ? `Variant ${q.variant}` : null].filter(Boolean).join(' - ')}
              </Text>
              <Text style={styles.questionText}>{q.questionText}</Text>

              <View style={styles.options}>
                {q.options.map((option, index) => (
                  <View key={`${q.id}-${option.label}`} style={[styles.option, index === q.correctOptionIndex && styles.correctOption]}>
                    <Text style={[styles.optionLabel, index === q.correctOptionIndex && styles.correctOptionLabel]}>{option.label}</Text>
                    <Text style={styles.optionText}>{option.text}</Text>
                  </View>
                ))}
              </View>

              {q.parseWarnings && q.parseWarnings.length > 0 ? (
                <View style={styles.warningBox}>
                  <Ionicons name="warning-outline" size={15} color={Colors.onErrorContainer} />
                  <Text style={styles.warningText}>{q.parseWarnings.join(' - ')}</Text>
                </View>
              ) : null}

              <View style={styles.actions}>
                <TouchableOpacity
                  style={[styles.actionBtn, styles.rejectBtn]}
                  disabled={busy}
                  onPress={() => verifyMutation.mutate({ id: q.id, action: 'reject' })}
                >
                  <Ionicons name="close" size={15} color={Colors.onErrorContainer} />
                  <Text style={[styles.actionText, { color: Colors.onErrorContainer }]}>Reject</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionBtn, styles.verifyBtn]}
                  disabled={busy}
                  onPress={() => verifyMutation.mutate({ id: q.id, action: 'verify' })}
                >
                  <Ionicons name="checkmark" size={15} color={Colors.onPrimary} />
                  <Text style={[styles.actionText, { color: Colors.onPrimary }]}>{busy ? 'Saving' : 'Verify'}</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        })
      )}
    </AdminScreen>
  );
}

function Badge({ label, tone }: { label: string; tone: 'good' | 'warn' | 'neutral' }) {
  const style = tone === 'good' ? styles.badgeGood : tone === 'warn' ? styles.badgeWarn : styles.badgeNeutral;
  return (
    <View style={[styles.badge, style]}>
      <Text style={styles.badgeText}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  sectionHeader: {
    fontSize: 13,
    fontFamily: 'SourceSans3_600SemiBold',
    color: Colors.onSurfaceVariant,
    textTransform: 'uppercase',
    marginBottom: 10,
  },
  importScroller: { marginBottom: 22 },
  importRow: { flexDirection: 'row', gap: 10, paddingRight: 16 },
  batchCard: {
    width: 190,
    padding: 12,
    borderRadius: 8,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  batchIcon: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: Colors.primaryFixed,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  batchTitle: { fontSize: 14, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurface },
  batchMeta: { fontSize: 12, fontFamily: 'SourceSans3_400Regular', color: Colors.onSurfaceVariant, marginTop: 2 },
  batchBadges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  importBtn: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 8,
    backgroundColor: Colors.primary,
    paddingVertical: 8,
  },
  importBtnText: { fontSize: 12, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onPrimary },
  emptyBox: { alignItems: 'center', gap: 8, padding: 28 },
  emptyText: { fontSize: 13, fontFamily: 'SourceSans3_400Regular', color: Colors.onSurfaceVariant },
  questionCard: {
    padding: 14,
    borderRadius: 8,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    marginBottom: 12,
  },
  questionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  questionNumber: { fontSize: 15, fontFamily: 'Lexend_700Bold', color: Colors.onSurface },
  paperMeta: { fontSize: 12, fontFamily: 'SourceSans3_400Regular', color: Colors.onSurfaceVariant, marginTop: 4 },
  questionText: { fontSize: 14, lineHeight: 20, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurface, marginTop: 12 },
  options: { gap: 8, marginTop: 12 },
  option: {
    flexDirection: 'row',
    gap: 10,
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    backgroundColor: Colors.surfaceContainerLow,
  },
  correctOption: { borderColor: Colors.primary, backgroundColor: Colors.primaryFixed },
  optionLabel: { width: 20, fontSize: 13, fontFamily: 'Lexend_700Bold', color: Colors.onSurfaceVariant },
  correctOptionLabel: { color: Colors.primary },
  optionText: { flex: 1, fontSize: 13, fontFamily: 'SourceSans3_400Regular', color: Colors.onSurface },
  warningBox: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-start',
    marginTop: 12,
    padding: 10,
    borderRadius: 8,
    backgroundColor: Colors.errorContainer,
  },
  warningText: { flex: 1, fontSize: 12, fontFamily: 'SourceSans3_400Regular', color: Colors.onErrorContainer },
  actions: { flexDirection: 'row', gap: 8, marginTop: 12 },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 8,
    paddingVertical: 9,
  },
  rejectBtn: { backgroundColor: Colors.errorContainer },
  verifyBtn: { backgroundColor: Colors.primary },
  actionText: { fontSize: 13, fontFamily: 'SourceSans3_600SemiBold' },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  badgeGood: { backgroundColor: Colors.secondaryContainer },
  badgeWarn: { backgroundColor: Colors.errorContainer },
  badgeNeutral: { backgroundColor: Colors.surfaceContainer },
  badgeText: { fontSize: 10, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurface, textTransform: 'uppercase' },
});
