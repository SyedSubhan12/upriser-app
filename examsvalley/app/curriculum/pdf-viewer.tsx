import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Platform,
  ActivityIndicator, Linking,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/colors';

export default function PdfViewerScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { url, title } = useLocalSearchParams<{ url: string; title?: string }>();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(!url);

  if (Platform.OS === 'web') {
    if (url) {
      Linking.openURL(url);
    }
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.closeBtn} onPress={() => router.back()}>
            <Ionicons name="close" size={22} color={Colors.primary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {title || 'Document'}
          </Text>
          <View style={{ width: 44 }} />
        </View>
        <View style={styles.webFallback}>
          <Ionicons name="document-outline" size={48} color={Colors.outlineVariant} />
          <Text style={styles.webFallbackTitle}>Opening in browser…</Text>
          <Text style={styles.webFallbackDesc}>
            The document is opening in a new tab.
          </Text>
          {url ? (
            <TouchableOpacity
              style={styles.openBtn}
              onPress={() => Linking.openURL(url)}
            >
              <Text style={styles.openBtnText}>Open Again</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
    );
  }

  const WebView = require('react-native-webview').WebView;

  const viewerUrl =
    Platform.OS === 'android'
      ? `https://docs.google.com/viewer?url=${encodeURIComponent(url ?? '')}&embedded=true`
      : url ?? '';

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.closeBtn} onPress={() => router.back()}>
          <Ionicons name="close" size={22} color={Colors.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {title || 'Document'}
        </Text>
        <View style={{ width: 44 }} />
      </View>

      {loading && !error && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.loadingText}>Loading document…</Text>
        </View>
      )}

      {error ? (
        <View style={styles.errorState}>
          <Ionicons name="alert-circle-outline" size={48} color={Colors.outlineVariant} />
          <Text style={styles.errorTitle}>Couldn't load document</Text>
          <Text style={styles.errorDesc}>
            Try opening it in your browser instead.
          </Text>
          <TouchableOpacity
            style={styles.openBtn}
            onPress={() => url && Linking.openURL(url)}
          >
            <Text style={styles.openBtnText}>Open in Browser</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <WebView
          style={styles.webview}
          source={{ uri: viewerUrl }}
          onLoadEnd={() => setLoading(false)}
          onError={() => {
            setLoading(false);
            setError(true);
          }}
          onHttpError={() => {
            setLoading(false);
            setError(true);
          }}
          startInLoadingState={false}
          allowsInlineMediaPlayback
          allowsBackForwardNavigationGestures={false}
        />
      )}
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
  },
  webview: { flex: 1 },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    top: 65,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surface,
    gap: 12,
    zIndex: 10,
  },
  loadingText: {
    fontSize: 14,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.textSecondary,
  },
  errorState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 10,
  },
  errorTitle: {
    fontSize: 17,
    fontFamily: 'Lexend_600SemiBold',
    color: Colors.textPrimary,
  },
  errorDesc: {
    fontSize: 14,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  openBtn: {
    marginTop: 8,
    backgroundColor: Colors.primary,
    paddingHorizontal: 24,
    paddingVertical: 11,
    borderRadius: Colors.radiusFull,
  },
  openBtnText: {
    fontSize: 14,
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
});
