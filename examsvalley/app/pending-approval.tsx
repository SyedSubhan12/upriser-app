import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/context/AuthContext';
import { Colors } from '@/constants/colors';

export default function PendingApprovalScreen() {
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: Colors.background }}
      contentContainerStyle={[styles.container, { paddingTop: insets.top + 32, paddingBottom: insets.bottom + 24 }]}
    >
      <View style={styles.iconWrap}>
        <Ionicons name="hourglass-outline" size={56} color={Colors.primary} />
      </View>
      <Text style={styles.title}>Account pending approval</Text>
      <Text style={styles.subtitle}>
        Hi {user?.name?.split(' ')[0] ?? 'there'} — thanks for joining ExamsValley as a teacher.
      </Text>
      <Text style={styles.body}>
        Our team is reviewing your account. You'll get full access to upload materials, create
        quizzes, and manage assignments as soon as an admin approves you.
      </Text>

      <View style={styles.infoCard}>
        <View style={styles.infoRow}>
          <Ionicons name="mail-outline" size={18} color={Colors.onSurfaceVariant} />
          <Text style={styles.infoText}>{user?.email}</Text>
        </View>
        <View style={styles.infoRow}>
          <Ionicons name="person-outline" size={18} color={Colors.onSurfaceVariant} />
          <Text style={styles.infoText}>Teacher</Text>
        </View>
      </View>

      <TouchableOpacity style={styles.button} onPress={logout}>
        <Text style={styles.buttonText}>Sign out</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: 24, alignItems: 'center' },
  iconWrap: {
    width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center',
    backgroundColor: Colors.primaryFixed, marginBottom: 24,
  },
  title: {
    fontSize: 24, fontFamily: 'Lexend_700Bold', color: Colors.onSurface, textAlign: 'center', marginBottom: 12,
  },
  subtitle: {
    fontSize: 15, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurface, textAlign: 'center', marginBottom: 8,
  },
  body: {
    fontSize: 14, fontFamily: 'SourceSans3_400Regular', color: Colors.onSurfaceVariant,
    textAlign: 'center', lineHeight: 21, marginBottom: 24,
  },
  infoCard: {
    width: '100%', backgroundColor: Colors.surface, borderRadius: 16, padding: 16,
    borderWidth: 1, borderColor: Colors.borderSubtle, marginBottom: 24, gap: 10,
  },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  infoText: { fontSize: 14, fontFamily: 'SourceSans3_400Regular', color: Colors.onSurface },
  button: {
    backgroundColor: Colors.primary, paddingHorizontal: 32, paddingVertical: 14,
    borderRadius: 999, marginTop: 8,
  },
  buttonText: { color: Colors.onPrimary, fontFamily: 'SourceSans3_600SemiBold', fontSize: 15 },
});
