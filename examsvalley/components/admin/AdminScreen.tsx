import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/colors';

interface AdminScreenProps {
  title: string;
  subtitle?: string;
  isLoading?: boolean;
  error?: unknown;
  onRefresh?: () => void;
  rightAction?: { label: string; onPress: () => void; icon?: keyof typeof Ionicons.glyphMap };
  children: React.ReactNode;
}

export function AdminScreen({ title, subtitle, isLoading, error, onRefresh, rightAction, children }: AdminScreenProps) {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  return (
    <View style={{ flex: 1, backgroundColor: Colors.background, paddingTop: insets.top }}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.canGoBack() ? router.back() : router.replace('/(tabs)/profile')} style={styles.iconBtn}>
          <Ionicons name="arrow-back" size={22} color={Colors.onSurface} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>
        {rightAction ? (
          <TouchableOpacity onPress={rightAction.onPress} style={styles.actionBtn}>
            {rightAction.icon ? <Ionicons name={rightAction.icon} size={16} color={Colors.onPrimary} /> : null}
            <Text style={styles.actionText}>{rightAction.label}</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {isLoading ? (
        <View style={styles.center}><ActivityIndicator color={Colors.primary} /></View>
      ) : error ? (
        <View style={styles.errorBox}>
          <Ionicons name="cloud-offline-outline" size={20} color={Colors.onErrorContainer} />
          <Text style={styles.errorText}>
            {(error as Error)?.message || "Couldn't load data."}
          </Text>
          {onRefresh ? (
            <TouchableOpacity onPress={onRefresh} style={styles.retryBtn}>
              <Text style={styles.retryText}>Retry</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24 }}
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16,
    paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: Colors.borderSubtle,
    backgroundColor: Colors.surface,
  },
  iconBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 18, fontFamily: 'Lexend_700Bold', color: Colors.onSurface },
  subtitle: { fontSize: 12, fontFamily: 'SourceSans3_400Regular', color: Colors.onSurfaceVariant, marginTop: 2 },
  actionBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: Colors.primary, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999,
  },
  actionText: { color: Colors.onPrimary, fontFamily: 'SourceSans3_600SemiBold', fontSize: 13 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  errorBox: {
    margin: 16, padding: 16, borderRadius: 12, backgroundColor: Colors.errorContainer,
    flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap',
  },
  errorText: { flex: 1, color: Colors.onErrorContainer, fontFamily: 'SourceSans3_400Regular', fontSize: 13 },
  retryBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: Colors.onErrorContainer },
  retryText: { color: Colors.errorContainer, fontFamily: 'SourceSans3_600SemiBold', fontSize: 12 },
});
