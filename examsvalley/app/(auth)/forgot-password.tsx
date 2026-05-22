import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput,
  ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { api } from '@/lib/api';
import { Colors } from '@/constants/colors';

export default function ForgotPasswordScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleRequestReset() {
    if (!email || !email.includes('@')) {
      Alert.alert('Invalid Email', 'Please enter a valid email address.');
      return;
    }

    setLoading(true);
    try {
      await api.post<any>('/api/auth/forgot-password', { email: email.trim().toLowerCase() });
      Alert.alert('Reset Code Sent', 'If an account exists with this email, a reset code has been sent.', [
        { 
          text: 'OK', 
          onPress: () => router.push({
            pathname: '/(auth)/reset-password',
            params: { email: email.trim().toLowerCase() }
          })
        }
      ]);
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Failed to request reset. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: Colors.surfaceBackground }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={[styles.container, { paddingTop: insets.top + 40 }]}
        keyboardShouldPersistTaps="handled"
      >
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color={Colors.onSurface} />
        </TouchableOpacity>

        <View style={styles.iconWrap}>
          <Ionicons name="key-outline" size={48} color={Colors.primary} />
        </View>

        <Text style={styles.title}>Forgot password?</Text>
        <Text style={styles.subtitle}>
          Enter your email address and we'll send you a 6-digit code to reset your password.
        </Text>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Email Address</Text>
          <View style={styles.inputRow}>
            <Ionicons name="mail-outline" size={18} color={Colors.outline} style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="you@example.com"
              placeholderTextColor={Colors.outlineVariant}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
            />
          </View>
        </View>

        <TouchableOpacity
          style={[styles.resetBtn, loading && { opacity: 0.7 }]}
          onPress={handleRequestReset}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color={Colors.onPrimary} />
          ) : (
            <Text style={styles.resetBtnText}>Send Reset Code</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: 24, alignItems: 'center' },
  backBtn: { position: 'absolute', left: 20, top: 40, width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  iconWrap: {
    width: 88, height: 88, borderRadius: 44, backgroundColor: Colors.primary + '18',
    alignItems: 'center', justifyContent: 'center', marginBottom: 24,
  },
  title: { fontSize: 24, fontFamily: 'Lexend_700Bold', color: Colors.textPrimary, marginBottom: 8 },
  subtitle: { fontSize: 15, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary, textAlign: 'center', lineHeight: 22, marginBottom: 32 },
  fieldGroup: { width: '100%', marginBottom: 24 },
  label: { fontSize: 12, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurfaceVariant, letterSpacing: 0.5, textTransform: 'uppercase', marginBottom: 6 },
  inputRow: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.borderSubtle,
    borderRadius: 12, paddingHorizontal: 12, minHeight: 48,
  },
  inputIcon: { marginRight: 8 },
  input: { flex: 1, fontSize: 15, fontFamily: 'SourceSans3_400Regular', color: Colors.onSurface, paddingVertical: 0 },
  resetBtn: {
    backgroundColor: Colors.primary, width: '100%', height: 50, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center', shadowColor: Colors.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8, elevation: 4,
  },
  resetBtnText: { color: Colors.onPrimary, fontSize: 16, fontFamily: 'Lexend_600SemiBold' },
});
