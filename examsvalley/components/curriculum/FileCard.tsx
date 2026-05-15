import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/colors';
import type { FileAsset } from '@/lib/api';

export const FILE_TYPE_COLORS: Record<string, string> = {
  qp: Colors.primary,
  ms: Colors.secondary,
  gt: Colors.accentWarning,
  er: Colors.tertiary,
  in: Colors.accentError,
  ir: Colors.accentError,
  other: Colors.outlineVariant,
};

export const FILE_TYPE_LABELS: Record<string, string> = {
  qp: 'QP',
  ms: 'MS',
  gt: 'GT',
  er: 'ER',
  in: 'IN',
  ir: 'IR',
  other: '?',
};

export const FILE_TYPE_FULL: Record<string, string> = {
  qp: 'Question Paper',
  ms: 'Mark Scheme',
  gt: 'Grade Threshold',
  er: "Examiner's Report",
  in: 'Insert',
  ir: 'Insert (Reading)',
  other: 'Resource',
};

const SESSION_LABELS: Record<string, string> = {
  m: 'Mar/Apr',
  s: 'May/Jun',
  w: 'Oct/Nov',
};

function formatSize(bytes?: number): string {
  if (!bytes) return '';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface Props {
  file: FileAsset;
  viewMode: 'list' | 'grid';
  onPress: (file: FileAsset) => void;
}

export function FileCard({ file, viewMode, onPress }: Props) {
  const ftColor = FILE_TYPE_COLORS[file.fileType] || Colors.outlineVariant;
  const ftLabel = FILE_TYPE_LABELS[file.fileType] || '?';
  const sessionLabel = file.session ? (SESSION_LABELS[file.session] || file.session) : null;

  if (viewMode === 'grid') {
    return (
      <TouchableOpacity style={styles.gridCard} activeOpacity={0.82} onPress={() => onPress(file)}>
        <View style={[styles.gridTypePill, { backgroundColor: ftColor + '18' }]}>
          <Text style={[styles.gridTypeText, { color: ftColor }]}>{ftLabel}</Text>
        </View>
        {file.year && (
          <Text style={styles.gridYear}>{file.year}</Text>
        )}
        {sessionLabel && (
          <Text style={styles.gridSession}>{sessionLabel}</Text>
        )}
        {file.paper != null && (
          <Text style={styles.gridPaper}>P{file.paper}{file.variant != null ? `/V${file.variant}` : ''}</Text>
        )}
        <View style={styles.gridOpenBtn}>
          <Ionicons name="arrow-forward-circle" size={20} color={ftColor} />
        </View>
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity style={styles.listRow} activeOpacity={0.82} onPress={() => onPress(file)}>
      <View style={[styles.listTypePill, { backgroundColor: ftColor + '18' }]}>
        <Text style={[styles.listTypeText, { color: ftColor }]}>{ftLabel}</Text>
      </View>
      <View style={styles.listInfo}>
        <Text style={styles.listTitle} numberOfLines={2}>{file.title}</Text>
        <View style={styles.metaRow}>
          {file.year && (
            <View style={styles.metaChip}>
              <Text style={styles.metaChipText}>{file.year}</Text>
            </View>
          )}
          {sessionLabel && (
            <View style={styles.metaChip}>
              <Text style={styles.metaChipText}>{sessionLabel}</Text>
            </View>
          )}
          {file.paper != null && (
            <View style={styles.metaChip}>
              <Text style={styles.metaChipText}>Paper {file.paper}</Text>
            </View>
          )}
          {file.variant != null && (
            <View style={styles.metaChip}>
              <Text style={styles.metaChipText}>V{file.variant}</Text>
            </View>
          )}
          {file.fileSize ? (
            <Text style={styles.fileSize}>{formatSize(file.fileSize)}</Text>
          ) : null}
        </View>
      </View>
      <View style={[styles.openBtn, { backgroundColor: ftColor + '12' }]}>
        <Ionicons name="open-outline" size={18} color={ftColor} />
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceCard,
    borderRadius: Colors.radiusMd,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    gap: 10,
    marginBottom: 6,
  },
  listTypePill: {
    width: 40,
    height: 40,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  listTypeText: { fontSize: 11, fontFamily: 'SourceSans3_600SemiBold', letterSpacing: 0.3 },
  listInfo: { flex: 1 },
  listTitle: { fontSize: 13, fontFamily: 'SourceSans3_600SemiBold', color: Colors.textPrimary, marginBottom: 5 },
  metaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 4 },
  metaChip: {
    backgroundColor: Colors.surfaceContainerLow,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  metaChipText: { fontSize: 10, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  fileSize: { fontSize: 10, fontFamily: 'SourceSans3_400Regular', color: Colors.outlineVariant },
  openBtn: {
    width: 34,
    height: 34,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  gridCard: {
    width: '31%',
    aspectRatio: 0.85,
    backgroundColor: Colors.surfaceCard,
    borderRadius: Colors.radiusMd,
    padding: 10,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  gridTypePill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    marginBottom: 2,
  },
  gridTypeText: { fontSize: 13, fontFamily: 'SourceSans3_600SemiBold', letterSpacing: 0.5 },
  gridYear: { fontSize: 16, fontFamily: 'Lexend_700Bold', color: Colors.textPrimary },
  gridSession: { fontSize: 11, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  gridPaper: { fontSize: 11, fontFamily: 'SourceSans3_600SemiBold', color: Colors.textSecondary },
  gridOpenBtn: { marginTop: 4 },
});
