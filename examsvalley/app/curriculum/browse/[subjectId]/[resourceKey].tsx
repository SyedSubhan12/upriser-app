import React, { useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, Platform, ActivityIndicator, Linking,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { Colors } from '@/constants/colors';
import { api, ResourceNode, FileAsset, API_BASE } from '@/lib/api';

const FILE_TYPE_COLORS: Record<string, string> = {
  qp: Colors.primary,
  ms: Colors.secondary,
  gt: Colors.accentWarning,
  er: Colors.tertiary,
  in: Colors.accentError,
  ir: Colors.accentError,
  other: Colors.outlineVariant,
};

const FILE_TYPE_LABELS: Record<string, string> = {
  qp: 'QP',
  ms: 'MS',
  gt: 'GT',
  er: 'ER',
  in: 'IN',
  ir: 'IR',
  other: '?',
};

const SESSION_LABELS: Record<string, string> = {
  m: 'Mar',
  s: 'Sum',
  w: 'Win',
};

function formatFileSize(bytes?: number): string {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface BreadcrumbItem {
  nodeId: string | null;
  title: string;
}

export default function ResourceBrowserScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { subjectId, resourceKey, catName, subjectName } = useLocalSearchParams<{
    subjectId: string;
    resourceKey: string;
    catName?: string;
    subjectName?: string;
  }>();

  const [breadcrumbs, setBreadcrumbs] = useState<BreadcrumbItem[]>([
    { nodeId: null, title: catName || resourceKey || 'Resources' },
  ]);

  const currentNode = breadcrumbs[breadcrumbs.length - 1];

  const { data: nodes = [], isLoading: nodesLoading } = useQuery<ResourceNode[]>({
    queryKey: ['resource-nodes', subjectId, resourceKey, currentNode.nodeId],
    queryFn: () => {
      const base = `/api/curriculum/subjects/${subjectId}/resource/${resourceKey}/nodes`;
      const url = currentNode.nodeId ? `${base}?parentNodeId=${currentNode.nodeId}` : base;
      return api.get<ResourceNode[]>(url);
    },
    staleTime: 5 * 60 * 1000,
    enabled: !!subjectId && !!resourceKey,
  });

  const { data: files = [], isLoading: filesLoading } = useQuery<FileAsset[]>({
    queryKey: ['node-files', currentNode.nodeId],
    queryFn: () => api.get<FileAsset[]>(`/api/curriculum/nodes/${currentNode.nodeId}/files`),
    staleTime: 5 * 60 * 1000,
    enabled: !!currentNode.nodeId,
  });

  function drillInto(node: ResourceNode) {
    setBreadcrumbs(prev => [...prev, { nodeId: node.id, title: node.title }]);
  }

  function navigateToBreadcrumb(idx: number) {
    setBreadcrumbs(prev => prev.slice(0, idx + 1));
  }

  function openFile(file: FileAsset) {
    const url = file.url || `${API_BASE}/api/curriculum/files/${file.id}/raw`;
    Linking.openURL(url).catch(() => {});
  }

  const isLoading = nodesLoading || (!!currentNode.nodeId && filesLoading);
  const hasContent = nodes.length > 0 || files.length > 0;

  return (
    <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 0) }]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => {
          if (breadcrumbs.length > 1) {
            setBreadcrumbs(prev => prev.slice(0, -1));
          } else {
            router.back();
          }
        }}>
          <Ionicons name="chevron-back" size={22} color={Colors.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {currentNode.title}
        </Text>
        <View style={styles.iconBtn} />
      </View>

      {breadcrumbs.length > 1 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.breadcrumbBar}
          contentContainerStyle={styles.breadcrumbContent}
        >
          {breadcrumbs.map((crumb, idx) => (
            <React.Fragment key={idx}>
              <TouchableOpacity
                onPress={() => navigateToBreadcrumb(idx)}
                disabled={idx === breadcrumbs.length - 1}
              >
                <Text style={[
                  styles.breadcrumbItem,
                  idx === breadcrumbs.length - 1 && styles.breadcrumbItemActive,
                ]}>
                  {crumb.title}
                </Text>
              </TouchableOpacity>
              {idx < breadcrumbs.length - 1 && (
                <Ionicons name="chevron-forward" size={14} color={Colors.outlineVariant} />
              )}
            </React.Fragment>
          ))}
        </ScrollView>
      )}

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>
        {subjectName && breadcrumbs.length === 1 && (
          <View style={styles.subjectChip}>
            <Ionicons name="school-outline" size={14} color={Colors.primary} />
            <Text style={styles.subjectChipText}>{subjectName}</Text>
          </View>
        )}

        {isLoading ? (
          <ActivityIndicator color={Colors.primary} style={{ marginVertical: 40 }} />
        ) : !hasContent ? (
          <View style={styles.emptyState}>
            <Ionicons name="folder-open-outline" size={48} color={Colors.outlineVariant} />
            <Text style={styles.emptyTitle}>No Resources Here</Text>
            <Text style={styles.emptyDesc}>
              No files have been uploaded for this section yet.
            </Text>
          </View>
        ) : (
          <>
            {nodes.length > 0 && (
              <View style={styles.section}>
                {files.length > 0 && (
                  <Text style={styles.sectionLabel}>Folders</Text>
                )}
                <View style={styles.nodeList}>
                  {nodes.map(node => (
                    <TouchableOpacity
                      key={node.id}
                      style={styles.nodeRow}
                      activeOpacity={0.82}
                      onPress={() => drillInto(node)}
                    >
                      <View style={styles.nodeFolderIcon}>
                        <Ionicons
                          name={node.nodeType === 'session' ? 'calendar-outline' : 'folder-outline'}
                          size={22}
                          color={Colors.primary}
                        />
                      </View>
                      <View style={styles.nodeInfo}>
                        <Text style={styles.nodeName}>{node.title}</Text>
                        {node.nodeType && (
                          <Text style={styles.nodeType}>{node.nodeType}</Text>
                        )}
                      </View>
                      <Ionicons name="chevron-forward" size={18} color={Colors.outlineVariant} />
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}

            {files.length > 0 && (
              <View style={styles.section}>
                {nodes.length > 0 && (
                  <Text style={styles.sectionLabel}>Files ({files.length})</Text>
                )}
                <View style={styles.fileList}>
                  {files.map(file => {
                    const ftColor = FILE_TYPE_COLORS[file.fileType] || Colors.outlineVariant;
                    const ftLabel = FILE_TYPE_LABELS[file.fileType] || '?';
                    return (
                      <TouchableOpacity
                        key={file.id}
                        style={styles.fileRow}
                        activeOpacity={0.82}
                        onPress={() => openFile(file)}
                      >
                        <View style={[styles.fileTypePill, { backgroundColor: ftColor + '18' }]}>
                          <Text style={[styles.fileTypePillText, { color: ftColor }]}>{ftLabel}</Text>
                        </View>
                        <View style={styles.fileInfo}>
                          <Text style={styles.fileName} numberOfLines={2}>{file.title}</Text>
                          <View style={styles.fileMeta}>
                            {file.year && (
                              <Text style={styles.fileMetaText}>{file.year}</Text>
                            )}
                            {file.session && (
                              <Text style={styles.fileMetaText}>
                                {SESSION_LABELS[file.session] || file.session}
                              </Text>
                            )}
                            {file.paper != null && (
                              <Text style={styles.fileMetaText}>Paper {file.paper}</Text>
                            )}
                            {file.variant != null && (
                              <Text style={styles.fileMetaText}>V{file.variant}</Text>
                            )}
                            {file.fileSize ? (
                              <Text style={styles.fileMetaText}>{formatFileSize(file.fileSize)}</Text>
                            ) : null}
                            {file.downloadCount > 0 && (
                              <View style={styles.downloadCount}>
                                <Ionicons name="download-outline" size={10} color={Colors.outlineVariant} />
                                <Text style={styles.downloadCountText}>{file.downloadCount}</Text>
                              </View>
                            )}
                          </View>
                        </View>
                        <View style={styles.openBtn}>
                          <Ionicons name="cloud-download-outline" size={20} color={Colors.primary} />
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.surfaceBackground },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 12,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderSubtle,
  },
  backBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: {
    flex: 1,
    fontSize: 17,
    fontFamily: 'Lexend_700Bold',
    color: Colors.textPrimary,
    textAlign: 'center',
  },
  iconBtn: { width: 44 },
  breadcrumbBar: {
    backgroundColor: Colors.surfaceCard,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderSubtle,
    maxHeight: 44,
  },
  breadcrumbContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 6,
  },
  breadcrumbItem: {
    fontSize: 13,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.textSecondary,
  },
  breadcrumbItemActive: {
    fontFamily: 'SourceSans3_600SemiBold',
    color: Colors.textPrimary,
  },
  subjectChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 4,
    backgroundColor: Colors.primary + '10',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Colors.radiusFull,
  },
  subjectChipText: { fontSize: 12, fontFamily: 'SourceSans3_600SemiBold', color: Colors.primary },
  section: { marginTop: 16, paddingHorizontal: 16 },
  sectionLabel: {
    fontSize: 13,
    fontFamily: 'SourceSans3_600SemiBold',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  nodeList: { gap: 8 },
  nodeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceCard,
    borderRadius: Colors.radiusMd,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    gap: 12,
  },
  nodeFolderIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: Colors.primary + '12',
    alignItems: 'center',
    justifyContent: 'center',
  },
  nodeInfo: { flex: 1 },
  nodeName: { fontSize: 15, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary },
  nodeType: {
    fontSize: 12,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.textSecondary,
    textTransform: 'capitalize',
    marginTop: 1,
  },
  fileList: { gap: 8 },
  fileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceCard,
    borderRadius: Colors.radiusMd,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    gap: 10,
  },
  fileTypePill: {
    width: 38,
    height: 38,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  fileTypePillText: { fontSize: 11, fontFamily: 'SourceSans3_600SemiBold', letterSpacing: 0.3 },
  fileInfo: { flex: 1 },
  fileName: { fontSize: 14, fontFamily: 'SourceSans3_600SemiBold', color: Colors.textPrimary, marginBottom: 4 },
  fileMeta: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  fileMetaText: {
    fontSize: 11,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.textSecondary,
    backgroundColor: Colors.borderSubtle,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  downloadCount: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  downloadCountText: { fontSize: 11, fontFamily: 'SourceSans3_400Regular', color: Colors.outlineVariant },
  openBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  emptyState: { alignItems: 'center', paddingVertical: 80, paddingHorizontal: 32, gap: 8 },
  emptyTitle: { fontSize: 17, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary },
  emptyDesc: {
    fontSize: 14,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 21,
  },
});
