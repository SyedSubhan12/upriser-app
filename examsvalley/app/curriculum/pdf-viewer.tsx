import React, { useState, useEffect, useMemo } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Platform,
  ActivityIndicator, Linking, useWindowDimensions, ScrollView, Modal,
  TextInput,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import * as WebBrowser from 'expo-web-browser';
import { Colors } from '@/constants/colors';
import { curriculumApi, FileAsset, ResourceNode } from '@/lib/api';

const FILE_TYPE_COLORS: Record<string, string> = {
  qp: '#004ac6',
  ms: '#006c4a',
  gt: '#D97706',
  er: '#6a1edb',
  in: '#DC2626',
  ir: '#DC2626',
  other: '#737686',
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

interface FileMetadata {
  id: string;
  title: string;
  url: string;
  fileType: string;
  nodeId?: string;
  year?: string;
  session?: string;
  paper?: string;
  variant?: string;
}

export default function PdfViewerScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;

  const params = useLocalSearchParams<{
    url: string;
    title?: string;
    fileId?: string;
    subjectId?: string;
    nodeId?: string;
    resourceKey?: string;
    fileType?: string;
    year?: string;
    session?: string;
    paper?: string;
    variant?: string;
  }>();

  // Primary file metadata
  const [primaryFile, setPrimaryFile] = useState<FileMetadata>({
    id: params.fileId || '',
    title: params.title || 'Document',
    url: params.url || '',
    fileType: params.fileType || 'other',
    nodeId: params.nodeId,
    year: params.year,
    session: params.session,
    paper: params.paper,
    variant: params.variant,
  });

  // Secondary file metadata (for split-screen)
  const [secondaryFile, setSecondaryFile] = useState<FileMetadata | null>(null);

  const [splitMode, setSplitMode] = useState(false);
  const [syncScroll, setSyncScroll] = useState(false);
  const [activeSelectorPane, setActiveSelectorPane] = useState<'primary' | 'secondary' | null>(null);

  // Cross-folder support: search scope & query
  const [scope, setScope] = useState<'folder' | 'all'>('folder');
  const [modalSearch, setModalSearch] = useState('');

  // Drill-down explorer states
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [folderHistory, setFolderHistory] = useState<{ id: string | null; title: string }[]>([
    { id: null, title: 'All Folders' }
  ]);

  // Dynamically resolve nodeId based on which pane's folder is active
  const activeNodeId = activeSelectorPane === 'secondary' && secondaryFile?.nodeId 
    ? secondaryFile.nodeId 
    : (primaryFile.nodeId || params.nodeId);

  // Load sibling files inside active folder
  const { data: siblingFiles = [] } = useQuery<FileAsset[]>({
    queryKey: ['curr-node-files', activeNodeId],
    queryFn: () => curriculumApi.getNodeFiles(activeNodeId!),
    enabled: !!activeNodeId,
  });

  // Load ALL files under the active subject/resource for cross-folder search
  const { data: allFiles = [] } = useQuery<FileAsset[]>({
    queryKey: ['curr-all-files', params.subjectId, params.resourceKey],
    queryFn: () => curriculumApi.getAllFiles(params.subjectId!, params.resourceKey!),
    enabled: !!params.subjectId && !!params.resourceKey,
  });

  // Load subfolders under the drill-down currentFolderId
  const { data: explorerNodes = [], isLoading: explorerNodesLoading } = useQuery<ResourceNode[]>({
    queryKey: ['curr-nodes', params.subjectId, params.resourceKey, currentFolderId],
    queryFn: () => curriculumApi.getResourceNodes(params.subjectId!, params.resourceKey!, currentFolderId),
    enabled: !!params.subjectId && !!params.resourceKey && scope === 'all',
  });

  // Load subfolder files under currentFolderId (only if currentFolderId is not null)
  const { data: explorerFiles = [], isLoading: explorerFilesLoading } = useQuery<FileAsset[]>({
    queryKey: ['curr-node-files', currentFolderId],
    queryFn: () => curriculumApi.getNodeFiles(currentFolderId!),
    enabled: !!currentFolderId && scope === 'all',
  });

  // Reset modal search and explorer path when opening sheet
  const openSelector = (pane: 'primary' | 'secondary') => {
    setScope('folder');
    setModalSearch('');
    setCurrentFolderId(null);
    setFolderHistory([{ id: null, title: 'All Folders' }]);
    setActiveSelectorPane(pane);
  };

  // Filtered files matching search query and selected folder scope
  const filteredModalFiles = useMemo(() => {
    const list = scope === 'folder' ? siblingFiles : allFiles;
    if (!modalSearch) return list;
    return list.filter(f => 
      f.title.toLowerCase().includes(modalSearch.toLowerCase()) ||
      (f.year && f.year.toString().includes(modalSearch)) ||
      (f.fileType && f.fileType.toLowerCase().includes(modalSearch.toLowerCase()))
    );
  }, [scope, siblingFiles, allFiles, modalSearch]);

  // Auto-detect a matching twin Question Paper (QP) or Mark Scheme (MS)
  const twinFile = useMemo(() => {
    if (!siblingFiles.length || !primaryFile.fileType || !primaryFile.year || !primaryFile.session) {
      return null;
    }
    return siblingFiles.find(f => 
      f.id !== primaryFile.id &&
      f.year === Number(primaryFile.year) &&
      f.session === primaryFile.session &&
      f.paper === Number(primaryFile.paper) &&
      f.variant === Number(primaryFile.variant) &&
      ((primaryFile.fileType === 'qp' && f.fileType === 'ms') || 
       (primaryFile.fileType === 'ms' && f.fileType === 'qp'))
    );
  }, [siblingFiles, primaryFile]);

  // Set twin automatically on initial load
  useEffect(() => {
    if (twinFile && !secondaryFile) {
      setSecondaryFile({
        id: twinFile.id,
        title: twinFile.title,
        url: twinFile.url || curriculumApi.getFileRawUrl(twinFile.id),
        fileType: twinFile.fileType,
        nodeId: twinFile.nodeId,
        year: twinFile.year?.toString(),
        session: twinFile.session,
        paper: twinFile.paper?.toString(),
        variant: twinFile.variant?.toString(),
      });
    }
  }, [twinFile]);

  // States for primary file
  const [primaryBase64, setPrimaryBase64] = useState<string | null>(null);
  const [primaryLoading, setPrimaryLoading] = useState(true);
  const [primaryError, setPrimaryError] = useState(false);

  // States for secondary file
  const [secondaryBase64, setSecondaryBase64] = useState<string | null>(null);
  const [secondaryLoading, setSecondaryLoading] = useState(false);
  const [secondaryError, setSecondaryError] = useState(false);

  const loadPdfFile = async (
    pdfUrl: string,
    setBase64: (val: string | null) => void,
    setLoadingState: (val: boolean) => void,
    setErrorState: (val: boolean) => void
  ) => {
    if (!pdfUrl) {
      setLoadingState(false);
      return;
    }
    try {
      setLoadingState(true);
      setErrorState(false);

      console.log("[PDF-VIEWER] Fetching PDF natively over ArrayBuffer:", pdfUrl);
      const response = await fetch(pdfUrl);
      if (!response.ok) {
        throw new Error(`HTTP error! Status: ${response.status}`);
      }

      const buffer = await response.arrayBuffer();
      const bytes = new Uint8Array(buffer);

      const toBase64 = (arr: Uint8Array): string => {
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
        let base64 = '';
        const len = arr.byteLength;
        for (let i = 0; i < len; i += 3) {
          const byte1 = arr[i];
          const byte2 = i + 1 < len ? arr[i + 1] : NaN;
          const byte3 = i + 2 < len ? arr[i + 2] : NaN;

          const enc1 = byte1 >> 2;
          const enc2 = ((byte1 & 3) << 4) | (byte2 >> 4);
          let enc3 = ((byte2 & 15) << 2) | (byte3 >> 6);
          let enc4 = byte3 & 63;

          if (isNaN(byte2)) {
            enc3 = enc4 = 64;
          } else if (isNaN(byte3)) {
            enc4 = 64;
          }

          base64 += chars.charAt(enc1) + chars.charAt(enc2) +
                    (enc3 === 64 ? '=' : chars.charAt(enc3)) +
                    (enc4 === 64 ? '=' : chars.charAt(enc4));
        }
        return base64;
      };

      const base64Str = toBase64(bytes);
      setBase64(base64Str);
      setLoadingState(false);
    } catch (err: any) {
      console.error("[PDF-VIEWER] Error loading PDF:", err);
      setErrorState(true);
      setLoadingState(false);
    }
  };

  // Primary loader hook
  useEffect(() => {
    if (primaryFile.url && Platform.OS === 'android') {
      let active = true;
      loadPdfFile(
        primaryFile.url,
        (val) => active && setPrimaryBase64(val),
        (val) => active && setPrimaryLoading(val),
        (val) => active && setPrimaryError(val)
      );
      return () => { active = false; };
    } else {
      setPrimaryLoading(false);
    }
  }, [primaryFile.url]);

  // Secondary loader hook
  useEffect(() => {
    if (secondaryFile?.url && Platform.OS === 'android') {
      let active = true;
      loadPdfFile(
        secondaryFile.url,
        (val) => active && setSecondaryBase64(val),
        (val) => active && setSecondaryLoading(val),
        (val) => active && setSecondaryError(val)
      );
      return () => { active = false; };
    } else {
      setSecondaryLoading(false);
    }
  }, [secondaryFile?.url]);

  const handleOpenExternally = async (url: string) => {
    if (!url) return;
    try {
      await WebBrowser.openBrowserAsync(url);
    } catch (e) {
      Linking.openURL(url);
    }
  };

  const handleSwap = () => {
    if (!secondaryFile) return;
    const tempFile = primaryFile;
    const tempBase64 = primaryBase64;
    const tempLoading = primaryLoading;
    const tempError = primaryError;

    setPrimaryFile(secondaryFile);
    setPrimaryBase64(secondaryBase64);
    setPrimaryLoading(secondaryLoading);
    setPrimaryError(secondaryError);

    setSecondaryFile(tempFile);
    setSecondaryBase64(tempBase64);
    setSecondaryLoading(tempLoading);
    setSecondaryError(tempError);
  };

  const handleSelectFile = (file: FileAsset) => {
    const fileUrl = file.url || curriculumApi.getFileRawUrl(file.id);
    const selectedMetadata = {
      id: file.id,
      title: file.title,
      url: fileUrl,
      fileType: file.fileType,
      nodeId: file.nodeId,
      year: file.year?.toString(),
      session: file.session,
      paper: file.paper?.toString(),
      variant: file.variant?.toString(),
    };

    if (activeSelectorPane === 'primary') {
      setPrimaryFile(selectedMetadata);
      setPrimaryBase64(null);
    } else if (activeSelectorPane === 'secondary') {
      setSecondaryFile(selectedMetadata);
      setSecondaryBase64(null);
    }
    setActiveSelectorPane(null);
  };

  if (Platform.OS === 'web') {
    if (primaryFile.url) {
      Linking.openURL(primaryFile.url);
    }
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.closeBtn} onPress={() => router.back()}>
            <Ionicons name="close" size={22} color={Colors.primary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {primaryFile.title}
          </Text>
          <View style={{ width: 44 }} />
        </View>
        <View style={styles.webFallback}>
          <Ionicons name="document-outline" size={48} color={Colors.outlineVariant} />
          <Text style={styles.webFallbackTitle}>Opening in browser…</Text>
          <Text style={styles.webFallbackDesc}>
            The document is opening in a new tab.
          </Text>
          {primaryFile.url ? (
            <TouchableOpacity
              style={styles.openBtn}
              onPress={() => handleOpenExternally(primaryFile.url)}
            >
              <Text style={styles.openBtnText}>Open Again</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
    );
  }

  const WebView = require('react-native-webview').WebView;
  const isAndroid = Platform.OS === 'android';

  const getPdfJsHtml = (base64: string | null) => `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=yes">
      <title>Document Viewer</title>
      <style>
        body {
          margin: 0;
          padding: 0;
          background-color: #121212;
          color: #ffffff;
          font-family: system-ui, -apple-system, sans-serif;
          display: flex;
          flex-direction: column;
          align-items: center;
          min-height: 100vh;
        }
        #loading {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          background-color: #121212;
          z-index: 9999;
          font-size: 14px;
          color: #a0a0a0;
        }
        .spinner {
          width: 40px;
          height: 40px;
          border: 3px solid rgba(0, 74, 198, 0.15);
          border-radius: 50%;
          border-top-color: #004ac6;
          animation: spin 0.8s linear infinite;
          margin-bottom: 16px;
        }
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        #container {
          width: 100%;
          max-width: 800px;
          padding: 8px 0;
          display: flex;
          flex-direction: column;
          align-items: center;
          box-sizing: border-box;
          gap: 12px;
        }
        .page-wrapper {
          position: relative;
          width: 95%;
          margin: 0 auto;
          box-shadow: 0 4px 12px rgba(0,0,0,0.5);
          border-radius: 8px;
          overflow: hidden;
          background-color: #1e1e1e;
        }
        canvas {
          display: block;
          width: 100%;
          height: auto;
        }
        .page-number {
          position: absolute;
          bottom: 8px;
          right: 8px;
          background: rgba(0, 0, 0, 0.6);
          color: #fff;
          padding: 2px 8px;
          border-radius: 4px;
          font-size: 11px;
        }
      </style>
      <script src="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/pdf.min.js"></script>
    </head>
    <body>
      <div id="loading">
        <div class="spinner"></div>
        <div id="loading-text">Loading document...</div>
      </div>
      <div id="container"></div>

      <script>
        try {
          const base64Data = "${base64 || ''}";
          
          // Convert base64 to Uint8Array
          const raw = window.atob(base64Data);
          const rawLength = raw.length;
          const array = new Uint8Array(new ArrayBuffer(rawLength));
          for(let i = 0; i < rawLength; i++) {
            array[i] = raw.charCodeAt(i);
          }

          pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/pdf.worker.min.js';

          const container = document.getElementById('container');
          const loadingEl = document.getElementById('loading');
          const loadingTextEl = document.getElementById('loading-text');

          pdfjsLib.getDocument({ data: array }).promise.then(async (pdf) => {
            loadingTextEl.innerText = "Rendering pages...";
            
            for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
              const pageWrapper = document.createElement('div');
              pageWrapper.className = 'page-wrapper';
              container.appendChild(pageWrapper);

              const canvas = document.createElement('canvas');
              pageWrapper.appendChild(canvas);

              const pageNumBadge = document.createElement('div');
              pageNumBadge.className = 'page-number';
              pageNumBadge.innerText = pageNum + ' / ' + pdf.numPages;
              pageWrapper.appendChild(pageNumBadge);

              const page = await pdf.getPage(pageNum);
              const viewport = page.getViewport({ scale: 1.5 });
              const context = canvas.getContext('2d');
              canvas.height = viewport.height;
              canvas.width = viewport.width;

              await page.render({
                canvasContext: context,
                viewport: viewport
              }).promise;

              if (pageNum === 1) {
                loadingEl.style.display = 'none';
              }
            }
            loadingEl.style.display = 'none';
          }).catch(err => {
            loadingEl.innerHTML = '<div style="color: #ef4444; padding: 24px; text-align: center; font-size: 16px;">' +
              '<div style="font-weight: bold; margin-bottom: 8px;">Failed to parse PDF data</div>' +
              '<div style="font-size: 13px; color: #a0a0a0;">' + err.message + '</div>' +
              '</div>';
          });
        } catch (globalErr) {
          document.getElementById('loading').innerHTML = '<div style="color: #ef4444; padding: 24px; text-align: center; font-size: 16px;">' +
            '<div style="font-weight: bold; margin-bottom: 8px;">Initialization error</div>' +
            '<div style="font-size: 13px; color: #a0a0a0;">' + globalErr.message + '</div>' +
            '</div>';
        }
      </script>
    </body>
    </html>
  `;

  const primarySource = isAndroid
    ? { html: getPdfJsHtml(primaryBase64) }
    : { uri: primaryFile.url };

  const secondarySource = isAndroid
    ? { html: getPdfJsHtml(secondaryBase64) }
    : { uri: secondaryFile?.url || '' };

  const canSplit = siblingFiles.length > 1;

  const renderPdfPanel = (
    file: FileMetadata,
    source: any,
    loading: boolean,
    error: boolean,
    base64: string | null,
    onSelectPress: () => void
  ) => {
    const ftColor = FILE_TYPE_COLORS[file.fileType] || Colors.outlineVariant;
    const ftLabel = FILE_TYPE_LABELS[file.fileType] || '?';

    return (
      <View style={styles.pane}>
        <View style={styles.paneHeader}>
          <View style={[styles.typeBadge, { backgroundColor: ftColor + '18' }]}>
            <Text style={[styles.typeBadgeText, { color: ftColor }]}>{ftLabel}</Text>
          </View>
          <Text style={styles.paneTitle} numberOfLines={1}>
            {file.title}
          </Text>
          <TouchableOpacity style={styles.paneActionBtn} onPress={onSelectPress}>
            <Ionicons name="chevron-down" size={16} color={Colors.outline} />
          </TouchableOpacity>
        </View>

        <View style={styles.paneContent}>
          {loading && !error && (
            <View style={styles.loadingOverlay}>
              <ActivityIndicator size="large" color={Colors.primary} />
              <Text style={styles.loadingText}>Loading document…</Text>
            </View>
          )}

          {error ? (
            <View style={styles.errorState}>
              <Ionicons 
                name="alert-circle-outline" 
                size={42} 
                color={Colors.outlineVariant} 
              />
              <Text style={styles.errorTitle}>Couldn't load document</Text>
              <TouchableOpacity
                style={styles.openBtn}
                onPress={() => handleOpenExternally(file.url)}
              >
                <Text style={styles.openBtnText}>Open in Browser</Text>
              </TouchableOpacity>
            </View>
          ) : (isAndroid && !base64) ? null : (
            <WebView
              style={styles.webview}
              source={source}
              onLoadEnd={() => {}}
              onError={(syntheticEvent: any) => {
                const { nativeEvent } = syntheticEvent;
                console.error("[PDF-VIEWER] WebView error:", nativeEvent);
              }}
              startInLoadingState={false}
              allowsInlineMediaPlayback
              allowsBackForwardNavigationGestures={false}
              originWhitelist={['*']}
              mixedContentMode="always"
              allowUniversalAccessFromFileURLs={true}
              scalesPageToFit={true}
              domStorageEnabled={true}
              javaScriptEnabled={true}
            />
          )}
        </View>
      </View>
    );
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Top Header Bar */}
      <View style={styles.header}>
        <TouchableOpacity 
          style={styles.closeBtn} 
          onPress={() => {
            if (splitMode) {
              setSplitMode(false);
            } else {
              router.back();
            }
          }}
        >
          <Ionicons name="close" size={22} color={Colors.primary} />
        </TouchableOpacity>
        
        <Text style={styles.headerTitle} numberOfLines={1}>
          {splitMode ? 'Multi-View Studio' : primaryFile.title}
        </Text>

        <View style={styles.headerActions}>
          {splitMode && (
            <TouchableOpacity 
              style={[styles.actionIconBtn, syncScroll && styles.actionIconBtnActive]} 
              onPress={() => setSyncScroll(!syncScroll)}
            >
              <Ionicons 
                name="swap-vertical" 
                size={18} 
                color={syncScroll ? Colors.onPrimary : Colors.primary} 
              />
            </TouchableOpacity>
          )}

          {splitMode && (
            <TouchableOpacity style={styles.actionIconBtn} onPress={handleSwap}>
              <Ionicons name="swap-horizontal" size={18} color={Colors.primary} />
            </TouchableOpacity>
          )}

          {canSplit && (
            <TouchableOpacity 
              style={[styles.splitToggleBtn, splitMode && styles.splitToggleBtnActive]} 
              onPress={() => {
                if (!secondaryFile && siblingFiles.length > 0) {
                  // Fallback secondary file selection if no twin was auto-detected
                  const fallback = siblingFiles.find(f => f.id !== primaryFile.id);
                  if (fallback) {
                    setSecondaryFile({
                      id: fallback.id,
                      title: fallback.title,
                      url: fallback.url || curriculumApi.getFileRawUrl(fallback.id),
                      fileType: fallback.fileType,
                      year: fallback.year?.toString(),
                      session: fallback.session,
                      paper: fallback.paper?.toString(),
                      variant: fallback.variant?.toString(),
                    });
                  }
                }
                setSplitMode(!splitMode);
              }}
            >
              <Ionicons 
                name="book-outline" 
                size={16} 
                color={splitMode ? Colors.onPrimary : Colors.primary} 
              />
              <Text style={[styles.splitToggleText as any, { color: splitMode ? Colors.onPrimary : Colors.primary }]}>
                {splitMode ? "Single" : "Split View"}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Main Workspace split panel */}
      <View style={[styles.workspace as any, splitMode && (isLandscape ? styles.rowSplit : styles.columnSplit) as any]}>
        {renderPdfPanel(
          primaryFile,
          primarySource,
          primaryLoading,
          primaryError,
          primaryBase64,
          () => openSelector('primary')
        )}

        {splitMode && secondaryFile && (
          <>
            <View style={isLandscape ? (styles.verticalSeparator as any) : (styles.horizontalSeparator as any)} />
            {renderPdfPanel(
              secondaryFile,
              secondarySource,
              secondaryLoading,
              secondaryError,
              secondaryBase64,
              () => openSelector('secondary')
            )}
          </>
        )}
      </View>

      {/* Manual Sibling Selector Sheet */}
      <Modal
        visible={activeSelectorPane !== null}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setActiveSelectorPane(null)}
      >
        <View style={styles.modalOverlay as any}>
          <View style={styles.modalContent as any}>
            <View style={styles.modalHeader as any}>
              <Text style={styles.modalHeaderTitle as any}>Select File to Load</Text>
              <TouchableOpacity onPress={() => setActiveSelectorPane(null)} style={styles.modalCloseBtn as any}>
                <Ionicons name="close" size={20} color={Colors.textPrimary} />
              </TouchableOpacity>
            </View>

            {/* Scope Tabs: Current Folder vs All Folders */}
            <View style={styles.scopeContainer as any}>
              <TouchableOpacity 
                style={[styles.scopeBtn as any, scope === 'folder' && styles.scopeBtnActive as any]}
                onPress={() => setScope('folder')}
              >
                <Text style={[styles.scopeBtnText as any, scope === 'folder' && styles.scopeBtnTextActive as any]}>Current Folder</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.scopeBtn as any, scope === 'all' && styles.scopeBtnActive as any]}
                onPress={() => setScope('all')}
              >
                <Text style={[styles.scopeBtnText as any, scope === 'all' && styles.scopeBtnTextActive as any]}>All Folders</Text>
              </TouchableOpacity>
            </View>

            {/* Search Input */}
            <View style={styles.searchBarContainer as any}>
              <Ionicons name="search" size={16} color={Colors.outline} style={styles.searchIcon as any} />
              <TextInput
                style={styles.searchInput as any}
                placeholder={scope === 'folder' ? "Search in this folder..." : "Search across all folders..."}
                placeholderTextColor={Colors.outline}
                value={modalSearch}
                onChangeText={setModalSearch}
                clearButtonMode="while-editing"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            {/* Breadcrumb Path Bar */}
            {scope === 'all' && !modalSearch && folderHistory.length > 1 && (
              <View style={styles.breadcrumbBar as any}>
                <TouchableOpacity 
                  style={styles.breadcrumbBackBtn as any}
                  onPress={() => {
                    const nextHistory = folderHistory.slice(0, -1);
                    setFolderHistory(nextHistory);
                    setCurrentFolderId(nextHistory[nextHistory.length - 1].id);
                  }}
                >
                  <Ionicons name="arrow-back" size={14} color={Colors.primary} />
                  <Text style={styles.breadcrumbBackText as any}>
                    Back to {folderHistory[folderHistory.length - 2].title}
                  </Text>
                </TouchableOpacity>
                <Text style={styles.currentFolderText as any} numberOfLines={1}>
                  {folderHistory[folderHistory.length - 1].title}
                </Text>
              </View>
            )}

            <ScrollView style={styles.modalList as any}>
              {scope === 'all' && !modalSearch ? (
                // Drill-down Explorer mode
                explorerNodesLoading || (currentFolderId && explorerFilesLoading) ? (
                  <View style={{ padding: 32, alignItems: 'center' }}>
                    <ActivityIndicator size="small" color={Colors.primary} />
                  </View>
                ) : explorerNodes.length === 0 && explorerFiles.length === 0 ? (
                  <View style={{ padding: 24, alignItems: 'center' }}>
                    <Text style={{ fontSize: 13, color: Colors.outline, fontFamily: 'SourceSans3_400Regular' }}>
                      This folder is empty.
                    </Text>
                  </View>
                ) : (
                  <>
                    {/* Subfolders */}
                    {explorerNodes.map(node => (
                      <TouchableOpacity
                        key={node.id}
                        style={styles.modalFolderItem as any}
                        onPress={() => {
                          setCurrentFolderId(node.id);
                          setFolderHistory([...folderHistory, { id: node.id, title: node.title }]);
                        }}
                      >
                        <View style={styles.folderIconContainer as any}>
                          <Ionicons name="folder-outline" size={18} color={Colors.primary} />
                        </View>
                        <Text style={styles.modalFolderTitle as any} numberOfLines={1}>
                          {node.title}
                        </Text>
                        <Ionicons name="chevron-forward" size={14} color={Colors.outline} />
                      </TouchableOpacity>
                    ))}

                    {/* Files */}
                    {explorerFiles.map(file => {
                      const ftColor = FILE_TYPE_COLORS[file.fileType] || Colors.outlineVariant;
                      const ftLabel = FILE_TYPE_LABELS[file.fileType] || '?';
                      const isSelected = activeSelectorPane === 'primary' 
                        ? file.id === primaryFile.id 
                        : file.id === secondaryFile?.id;

                      return (
                        <TouchableOpacity
                          key={file.id}
                          style={[styles.modalItem as any, isSelected && styles.modalItemActive as any]}
                          onPress={() => handleSelectFile(file)}
                        >
                          <View style={[styles.modalTypeBadge as any, { backgroundColor: ftColor + '18' }]}>
                            <Text style={[styles.modalTypeText as any, { color: ftColor }]}>{ftLabel}</Text>
                          </View>
                          <Text style={[styles.modalItemTitle as any, isSelected && styles.modalItemTitleActive as any]} numberOfLines={1}>
                            {file.title}
                          </Text>
                          {isSelected && (
                            <Ionicons name="checkmark-circle" size={18} color={Colors.primary} />
                          )}
                        </TouchableOpacity>
                      );
                    })}
                  </>
                )
              ) : (
                // Flat searchable list mode (Current Folder or Search results)
                filteredModalFiles.length === 0 ? (
                  <View style={{ padding: 24, alignItems: 'center' }}>
                    <Text style={{ fontSize: 13, color: Colors.outline, fontFamily: 'SourceSans3_400Regular' }}>
                      No matching files found.
                    </Text>
                  </View>
                ) : (
                  filteredModalFiles.map((file) => {
                    const ftColor = FILE_TYPE_COLORS[file.fileType] || Colors.outlineVariant;
                    const ftLabel = FILE_TYPE_LABELS[file.fileType] || '?';
                    const isSelected = activeSelectorPane === 'primary' 
                      ? file.id === primaryFile.id 
                      : file.id === secondaryFile?.id;

                    return (
                      <TouchableOpacity
                        key={file.id}
                        style={[styles.modalItem as any, isSelected && styles.modalItemActive as any]}
                        onPress={() => handleSelectFile(file)}
                      >
                        <View style={[styles.modalTypeBadge as any, { backgroundColor: ftColor + '18' }]}>
                          <Text style={[styles.modalTypeText as any, { color: ftColor }]}>{ftLabel}</Text>
                        </View>
                        <Text style={[styles.modalItemTitle as any, isSelected && styles.modalItemTitleActive as any]} numberOfLines={1}>
                          {file.title}
                        </Text>
                        {isSelected && (
                          <Ionicons name="checkmark-circle" size={18} color={Colors.primary} />
                        )}
                      </TouchableOpacity>
                    );
                  })
                )
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.surface },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 4,
    paddingRight: 12,
    paddingVertical: 10,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderSubtle,
    zIndex: 20,
  },
  closeBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    fontSize: 16,
    fontFamily: 'Lexend_700Bold',
    color: Colors.textPrimary,
    textAlign: 'center',
    marginHorizontal: 8,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: Colors.primary + '10',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionIconBtnActive: {
    backgroundColor: Colors.primary,
  },
  splitToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    height: 36,
    borderRadius: Colors.radiusFull,
    borderWidth: 1,
    borderColor: Colors.primary + '30',
    backgroundColor: Colors.primary + '10',
  },
  splitToggleBtnActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  splitToggleText: {
    fontSize: 12,
    fontFamily: 'SourceSans3_600SemiBold',
  },
  workspace: {
    flex: 1,
    backgroundColor: Colors.surfaceBackground,
  },
  columnSplit: {
    flexDirection: 'column',
  },
  rowSplit: {
    flexDirection: 'row',
  },
  pane: {
    flex: 1,
    backgroundColor: Colors.surface,
  },
  paneHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    height: 42,
    backgroundColor: Colors.surfaceContainerLow || '#F1F5F9',
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderSubtle,
    gap: 8,
  },
  typeBadge: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 5,
  },
  typeBadgeText: {
    fontSize: 10,
    fontFamily: 'SourceSans3_700Bold',
  },
  paneTitle: {
    flex: 1,
    fontSize: 12,
    fontFamily: 'SourceSans3_600SemiBold',
    color: Colors.textPrimary,
  },
  paneActionBtn: {
    padding: 6,
  },
  paneContent: {
    flex: 1,
    position: 'relative',
  },
  verticalSeparator: {
    width: 2,
    backgroundColor: Colors.borderSubtle,
  },
  horizontalSeparator: {
    height: 2,
    backgroundColor: Colors.borderSubtle,
  },
  webview: { flex: 1 },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surface,
    gap: 10,
    zIndex: 10,
  },
  loadingText: {
    fontSize: 13,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.textSecondary,
  },
  errorState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    gap: 8,
  },
  errorTitle: {
    fontSize: 15,
    fontFamily: 'Lexend_600SemiBold',
    color: Colors.textPrimary,
  },
  openBtn: {
    marginTop: 6,
    backgroundColor: Colors.primary,
    paddingHorizontal: 20,
    paddingVertical: 9,
    borderRadius: Colors.radiusFull,
  },
  openBtnText: {
    fontSize: 13,
    fontFamily: 'SourceSans3_600SemiBold',
    color: Colors.onPrimary,
  },
  webFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 10,
  },
  webFallbackTitle: {
    fontSize: 17,
    fontFamily: 'Lexend_600SemiBold',
    color: Colors.textPrimary,
  },
  webFallbackDesc: {
    fontSize: 14,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  // Modal Selector styles
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
  },
  modalContent: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '65%',
    paddingBottom: 24,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderSubtle,
  },
  modalHeaderTitle: {
    flex: 1,
    fontSize: 16,
    fontFamily: 'Lexend_600SemiBold',
    color: Colors.textPrimary,
  },
  modalCloseBtn: {
    padding: 6,
  },
  // Explorer folder styles
  modalFolderItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderSubtle,
    gap: 10,
  },
  folderIconContainer: {
    width: 32,
    height: 32,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary + '08',
  },
  modalFolderTitle: {
    flex: 1,
    fontSize: 13,
    fontFamily: 'SourceSans3_600SemiBold',
    color: Colors.textPrimary,
  },
  // Breadcrumbs styles
  breadcrumbBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderSubtle,
    backgroundColor: '#F8FAFC',
    gap: 8,
  },
  breadcrumbBackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  breadcrumbBackText: {
    fontSize: 12,
    fontFamily: 'SourceSans3_600SemiBold',
    color: Colors.primary,
  },
  currentFolderText: {
    flex: 1,
    fontSize: 12,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.textSecondary,
    textAlign: 'right',
  },
  // Scope selector styles
  scopeContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
  },
  scopeBtn: {
    flex: 1,
    height: 38,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  scopeBtnActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  scopeBtnText: {
    fontSize: 13,
    fontFamily: 'SourceSans3_600SemiBold',
    color: Colors.textSecondary,
  },
  scopeBtnTextActive: {
    color: Colors.onPrimary,
  },
  // Search bar styles
  searchBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginBottom: 6,
    height: 42,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.textPrimary,
    padding: 0,
  },
  modalList: {
    paddingHorizontal: 16,
    marginTop: 8,
  },
  modalItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderSubtle,
    gap: 10,
  },
  modalItemActive: {
    backgroundColor: Colors.primary + '08',
  },
  modalTypeBadge: {
    width: 32,
    height: 32,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTypeText: {
    fontSize: 10,
    fontFamily: 'SourceSans3_700Bold',
  },
  modalItemTitle: {
    flex: 1,
    fontSize: 13,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.textSecondary,
  },
  modalItemTitleActive: {
    fontFamily: 'SourceSans3_600SemiBold',
    color: Colors.primary,
  },
}) as any;
