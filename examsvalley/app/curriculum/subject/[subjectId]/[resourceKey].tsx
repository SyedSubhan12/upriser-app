import React, { useState, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, Platform,
  ActivityIndicator, TextInput,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { Linking } from 'react-native';
import type { ComponentProps } from 'react';
import { Colors } from '@/constants/colors';
import { curriculumApi, ResourceNode, FileAsset } from '@/lib/api';
import { CurriculumBreadcrumb } from '@/components/curriculum/CurriculumBreadcrumb';
import { FileCard, FILE_TYPE_LABELS } from '@/components/curriculum/FileCard';

type IoniconsName = ComponentProps<typeof Ionicons>['name'];
type ViewMode = 'list' | 'grid';

interface FolderNodeProps {
  node: ResourceNode;
  subjectId: string;
  resourceKey: string;
  viewMode: ViewMode;
  depth: number;
  onFilePress: (file: FileAsset) => void;
}

function FolderNode({ node, subjectId, resourceKey, viewMode, depth, onFilePress }: FolderNodeProps) {
  const [expanded, setExpanded] = useState(false);

  const { data: childNodes = [], isLoading: childrenLoading } = useQuery<ResourceNode[]>({
    queryKey: ['curr-nodes', subjectId, resourceKey, node.id],
    queryFn: () => curriculumApi.getResourceNodes(subjectId, resourceKey, node.id),
    enabled: expanded,
    staleTime: 5 * 60 * 1000,
  });

  const { data: files = [], isLoading: filesLoading } = useQuery<FileAsset[]>({
    queryKey: ['curr-node-files', node.id],
    queryFn: () => curriculumApi.getNodeFiles(node.id),
    enabled: expanded,
    staleTime: 5 * 60 * 1000,
  });

  const isLoading = expanded && (childrenLoading || filesLoading);
  const indentPad = depth * 14;

  return (
    <View>
      <TouchableOpacity
        style={[styles.folderRow, { paddingLeft: 16 + indentPad }]}
        activeOpacity={0.75}
        onPress={() => setExpanded(v => !v)}
      >
        <View style={[styles.folderIconWrap, expanded && styles.folderIconWrapOpen]}>
          <Ionicons
            name={(expanded ? 'folder-open-outline' : 'folder-outline') as IoniconsName}
            size={18}
            color={expanded ? Colors.primary : Colors.onSurfaceVariant}
          />
        </View>
        <Text style={[styles.folderTitle, expanded && styles.folderTitleOpen]}>
          {node.title}
        </Text>
        {isLoading ? (
          <ActivityIndicator size="small" color={Colors.primary} style={{ marginRight: 4 }} />
        ) : (
          <Ionicons
            name={(expanded ? 'chevron-down' : 'chevron-forward') as IoniconsName}
            size={16}
            color={Colors.outlineVariant}
          />
        )}
      </TouchableOpacity>

      {expanded && (
        <View style={styles.folderContent}>
          {childNodes.map(child => (
            <FolderNode
              key={child.id}
              node={child}
              subjectId={subjectId}
              resourceKey={resourceKey}
              viewMode={viewMode}
              depth={depth + 1}
              onFilePress={onFilePress}
            />
          ))}

          {viewMode === 'grid' ? (
            <View style={[styles.fileGrid, { paddingLeft: 16 + indentPad }]}>
              {files.map(f => (
                <FileCard key={f.id} file={f} viewMode="grid" onPress={onFilePress} />
              ))}
            </View>
          ) : (
            <View style={{ paddingHorizontal: 12, paddingLeft: 16 + indentPad }}>
              {files.map(f => (
                <FileCard key={f.id} file={f} viewMode="list" onPress={onFilePress} />
              ))}
            </View>
          )}

          {!isLoading && childNodes.length === 0 && files.length === 0 && (
            <View style={[styles.emptyFolder, { paddingLeft: 16 + indentPad + 8 }]}>
              <Ionicons name="document-outline" size={16} color={Colors.outlineVariant} />
              <Text style={styles.emptyFolderText}>No files here yet</Text>
            </View>
          )}
        </View>
      )}
    </View>
  );
}

export default function ResourceBrowserScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { subjectId, resourceKey, catName, subjectName, qualName, boardKey } = useLocalSearchParams<{
    subjectId: string;
    resourceKey: string;
    catName?: string;
    subjectName?: string;
    qualName?: string;
    boardKey?: string;
  }>();

  const [searchQuery, setSearchQuery] = useState('');
  const [filterYear, setFilterYear] = useState<number | null>(null);
  const [filterType, setFilterType] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('list');

  const { data: allFiles = [], isLoading: allFilesLoading } = useQuery<FileAsset[]>({
    queryKey: ['curr-all-files', subjectId, resourceKey],
    queryFn: () => curriculumApi.getAllFiles(subjectId, resourceKey),
    staleTime: 5 * 60 * 1000,
    enabled: !!subjectId && !!resourceKey,
  });

  const { data: rootNodes = [], isLoading: rootLoading, isError, refetch } = useQuery<ResourceNode[]>({
    queryKey: ['curr-nodes', subjectId, resourceKey, null],
    queryFn: () => curriculumApi.getResourceNodes(subjectId, resourceKey, null),
    staleTime: 5 * 60 * 1000,
    enabled: !!subjectId && !!resourceKey,
  });

  const availableYears = Array.from(
    new Set(allFiles.filter(f => f.year != null).map(f => f.year!))
  ).sort((a, b) => b - a);

  const availableTypes = Array.from(new Set(allFiles.map(f => f.fileType)));

  const isSearchMode = searchQuery.length > 0 || filterYear !== null || filterType !== null;

  const filteredFiles = allFiles.filter(file => {
    const matchSearch = !searchQuery || file.title.toLowerCase().includes(searchQuery.toLowerCase());
    const matchYear = filterYear === null || file.year === filterYear;
    const matchType = filterType === null || file.fileType === filterType;
    return matchSearch && matchYear && matchType;
  });

  const handleFilePress = useCallback((file: FileAsset) => {
    const url = file.url || curriculumApi.getFileRawUrl(file.id);
    if (Platform.OS === 'web') {
      Linking.openURL(url);
    } else {
      router.push({
        pathname: '/curriculum/pdf-viewer',
        params: { 
          url, 
          title: file.title,
          fileId: file.id,
          subjectId: file.subjectId,
          nodeId: file.nodeId,
          resourceKey: file.resourceKey,
          fileType: file.fileType,
          year: file.year?.toString() || '',
          session: file.session || '',
          paper: file.paper?.toString() || '',
          variant: file.variant?.toString() || '',
        },
      });
    }
  }, [router]);

  const clearFilters = () => {
    setSearchQuery('');
    setFilterYear(null);
    setFilterType(null);
  };

  const hasActiveFilters = isSearchMode;

  const breadcrumbItems = [
    ...(qualName ? [{ label: qualName }] : []),
    { label: subjectName || 'Subject', onPress: () => router.back() },
    { label: catName || resourceKey || 'Resources' },
  ];

  return (
    <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 0) }]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={22} color={Colors.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>{catName || resourceKey || 'Resources'}</Text>
        <TouchableOpacity
          style={styles.viewToggleBtn}
          onPress={() => setViewMode(v => v === 'list' ? 'grid' : 'list')}
        >
          <Ionicons
            name={(viewMode === 'list' ? 'grid-outline' : 'list-outline') as IoniconsName}
            size={20}
            color={Colors.primary}
          />
        </TouchableOpacity>
      </View>

      <CurriculumBreadcrumb items={breadcrumbItems} />

      <View style={styles.searchArea}>
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={17} color={Colors.outline} style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchInput}
            placeholder={`Search ${catName || 'papers'}...`}
            placeholderTextColor={Colors.outlineVariant}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={17} color={Colors.outline} />
            </TouchableOpacity>
          )}
        </View>

        {(availableYears.length > 0 || availableTypes.length > 0) && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterChipsRow}
          >
            {hasActiveFilters && (
              <TouchableOpacity style={styles.clearBtn} onPress={clearFilters}>
                <Ionicons name="close-circle" size={14} color={Colors.accentError} />
                <Text style={styles.clearBtnText}>Clear</Text>
              </TouchableOpacity>
            )}

            {availableTypes.length > 1 && availableTypes.map(type => (
              <TouchableOpacity
                key={type}
                style={[styles.filterChip, filterType === type && styles.filterChipActive]}
                onPress={() => setFilterType(filterType === type ? null : type)}
              >
                <Text style={[styles.filterChipText, filterType === type && styles.filterChipTextActive]}>
                  {FILE_TYPE_LABELS[type] || type.toUpperCase()}
                </Text>
              </TouchableOpacity>
            ))}

            {availableYears.length > 1 && (
              <View style={styles.filterSep} />
            )}

            {availableYears.map(year => (
              <TouchableOpacity
                key={year}
                style={[styles.filterChip, filterYear === year && styles.filterChipYearActive]}
                onPress={() => setFilterYear(filterYear === year ? null : year)}
              >
                <Text style={[styles.filterChipText, filterYear === year && styles.filterChipTextActive]}>
                  {year}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}
      </View>

      {isSearchMode && (
        <View style={styles.resultsBanner}>
          <Ionicons name="search-outline" size={14} color={Colors.textSecondary} />
          <Text style={styles.resultsBannerText}>
            {filteredFiles.length} result{filteredFiles.length !== 1 ? 's' : ''}
            {filterYear ? ` · ${filterYear}` : ''}
            {filterType ? ` · ${FILE_TYPE_LABELS[filterType] || filterType.toUpperCase()}` : ''}
          </Text>
        </View>
      )}

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 120 }}>
        {isSearchMode ? (
          allFilesLoading ? (
            <ActivityIndicator color={Colors.primary} style={{ marginVertical: 48 }} />
          ) : filteredFiles.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="search-outline" size={48} color={Colors.outlineVariant} />
              <Text style={styles.emptyTitle}>No Results Found</Text>
              <Text style={styles.emptyDesc}>Try adjusting your search or filters.</Text>
              <TouchableOpacity style={styles.retryBtn} onPress={clearFilters}>
                <Text style={styles.retryBtnText}>Clear Filters</Text>
              </TouchableOpacity>
            </View>
          ) : viewMode === 'grid' ? (
            <View style={styles.gridContainer}>
              {filteredFiles.map(f => (
                <FileCard key={f.id} file={f} viewMode="grid" onPress={handleFilePress} />
              ))}
            </View>
          ) : (
            <View style={styles.listContainer}>
              {filteredFiles.map(f => (
                <FileCard key={f.id} file={f} viewMode="list" onPress={handleFilePress} />
              ))}
            </View>
          )
        ) : rootLoading ? (
          <ActivityIndicator color={Colors.primary} style={{ marginVertical: 48 }} />
        ) : isError ? (
          <View style={styles.emptyState}>
            <Ionicons name="cloud-offline-outline" size={48} color={Colors.outlineVariant} />
            <Text style={styles.emptyTitle}>Couldn't Load Resources</Text>
            <Text style={styles.emptyDesc}>Check your connection and try again.</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={() => refetch()}>
              <Text style={styles.retryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : rootNodes.length === 0 && allFiles.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="folder-open-outline" size={56} color={Colors.outlineVariant} />
            <Text style={styles.emptyTitle}>No Resources Yet</Text>
            <Text style={styles.emptyDesc}>
              No {catName || 'resources'} have been uploaded for this subject yet.
            </Text>
          </View>
        ) : (
          <View style={styles.treeContainer}>
            {rootNodes.length > 0 ? (
              <>
                <View style={styles.treeHeader}>
                  <Ionicons name="folder-outline" size={14} color={Colors.textSecondary} />
                  <Text style={styles.treeHeaderText}>
                    {rootNodes.length} folder{rootNodes.length !== 1 ? 's' : ''} · tap to expand
                  </Text>
                </View>
                {rootNodes.map(node => (
                  <FolderNode
                    key={node.id}
                    node={node}
                    subjectId={subjectId}
                    resourceKey={resourceKey}
                    viewMode={viewMode}
                    depth={0}
                    onFilePress={handleFilePress}
                  />
                ))}
              </>
            ) : (
              <View style={styles.listContainer}>
                {allFiles.map(f => (
                  <FileCard key={f.id} file={f} viewMode={viewMode} onPress={handleFilePress} />
                ))}
              </View>
            )}
          </View>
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
    paddingLeft: 8,
    paddingRight: 12,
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
  viewToggleBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary + '10',
    borderRadius: 10,
  },
  searchArea: {
    backgroundColor: Colors.surface,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderSubtle,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceBackground,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
    marginHorizontal: 12,
    marginTop: 8,
    marginBottom: 6,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.onSurface,
  },
  filterChipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    gap: 6,
    paddingBottom: 4,
  },
  clearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: Colors.accentError + '12',
    borderRadius: Colors.radiusFull,
    borderWidth: 1,
    borderColor: Colors.accentError + '30',
  },
  clearBtnText: { fontSize: 12, fontFamily: 'SourceSans3_600SemiBold', color: Colors.accentError },
  filterChip: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    backgroundColor: Colors.surfaceCard,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    borderRadius: Colors.radiusFull,
  },
  filterChipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  filterChipYearActive: { backgroundColor: Colors.secondary, borderColor: Colors.secondary },
  filterChipText: { fontSize: 12, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurface },
  filterChipTextActive: { color: Colors.onPrimary },
  filterSep: { width: 1, height: 20, backgroundColor: Colors.borderSubtle, marginHorizontal: 4 },
  resultsBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: Colors.primary + '08',
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderSubtle,
  },
  resultsBannerText: { fontSize: 12, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  treeContainer: { paddingTop: 8 },
  treeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  treeHeaderText: { fontSize: 12, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  folderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 16,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderSubtle,
    backgroundColor: Colors.surface,
    gap: 10,
  },
  folderIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: Colors.surfaceContainerLow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  folderIconWrapOpen: { backgroundColor: Colors.primary + '15' },
  folderTitle: {
    flex: 1,
    fontSize: 15,
    fontFamily: 'SourceSans3_600SemiBold',
    color: Colors.textPrimary,
  },
  folderTitleOpen: { color: Colors.primary },
  folderContent: { backgroundColor: Colors.surfaceBackground },
  fileGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingRight: 12,
    paddingVertical: 10,
    gap: 8,
  },
  emptyFolder: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 12,
    paddingRight: 16,
  },
  emptyFolderText: { fontSize: 13, fontFamily: 'SourceSans3_400Regular', color: Colors.outlineVariant },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 12,
    gap: 8,
  },
  listContainer: { padding: 12, gap: 6 },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 80,
    paddingHorizontal: 32,
    gap: 8,
  },
  emptyTitle: { fontSize: 17, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary },
  emptyDesc: {
    fontSize: 14,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 21,
  },
  retryBtn: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: Colors.radiusFull,
    marginTop: 8,
  },
  retryBtnText: { fontSize: 14, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onPrimary },
});
