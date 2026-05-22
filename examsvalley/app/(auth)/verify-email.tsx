import React, { useState, useRef } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput,
  ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { api } from '@/lib/api';
import { Colors } from '@/constants/colors';

export default function VerifyEmailScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { email } = useLocalSearchParams<{ email: string }>();
  
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const inputs = useRef<TextInput[]>([]);

  const handleOtpChange = (value: string, index: number) => {
    const newOtp = [...otp];
    newOtp[index] = value;
    setOtp(newOtp);

    // Auto-focus next input
    if (value && index < 5) {
      inputs.current[index + 1]?.focus();
    }
  };

  const handleKeyPress = (e: any, index: number) => {
    if (e.nativeEvent.key === 'Backspace' && !otp[index] && index > 0) {
      inputs.current[index - 1]?.focus();
    }
  };

  async function handleVerify() {
    const code = otp.join('');
    if (code.length < 6) {
      Alert.alert('Invalid code', 'Please enter all 6 digits.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.post<any>('/api/auth/verify-email-otp', {
        email: email?.toLowerCase(),
        otp: code
      });

      Alert.alert('Success', res.message || 'Email verified successfully!', [
        { text: 'Log In', onPress: () => router.replace('/(auth)/login') }
      ]);
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Failed to verify email. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    setResending(true);
    try {
      await api.post('/api/auth/resend-verification', { email: email?.toLowerCase() });
      Alert.alert('Code Sent', 'A new verification code has been sent to your email.');
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Failed to resend code.');
    } finally {
      setResending(false);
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
          <Ionicons name="mail-unread-outline" size={48} color={Colors.primary} />
        </View>

        <Text style={styles.title}>Verify your email</Text>
        <Text style={styles.subtitle}>
          We've sent a 6-digit code to{'\n'}
          <Text style={styles.emailText}>{email}</Text>
        </Text>

        <View style={styles.otpContainer}>
          {otp.map((digit, index) => (
            <TextInput
              key={index}
              ref={(ref) => { inputs.current[index] = ref as TextInput; }}
              style={styles.otpInput}
              value={digit}
              onChangeText={(value) => handleOtpChange(value, index)}
              onKeyPress={(e) => handleKeyPress(e, index)}
              keyboardType="number-pad"
              maxLength={1}
              selectTextOnFocus
            />
          ))}
        </View>

        <TouchableOpacity
          style={[styles.verifyBtn, loading && { opacity: 0.7 }]}
          onPress={handleVerify}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color={Colors.onPrimary} />
          ) : (
            <Text style={styles.verifyBtnText}>Verify & Continue</Text>
          )}
        </TouchableOpacity>

        <View style={styles.resendRow}>
          <Text style={styles.resendText}>Didn't receive the code? </Text>
          <TouchableOpacity onPress={handleResend} disabled={resending}>
            {resending ? (
              <ActivityIndicator size="small" color={Colors.primary} />
            ) : (
              <Text style={styles.resendLink}>Resend Code</Text>
            )}
          </TouchableOpacity>
        </View>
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
  emailText: { color: Colors.textPrimary, fontFamily: 'SourceSans3_600SemiBold' },
  otpContainer: { flexDirection: 'row', justifyContent: 'center', gap: 10, marginBottom: 32, width: '100%' },
  otpInput: {
    width: 48, height: 56, backgroundColor: Colors.surface, borderSize: 1, borderColor: Colors.borderSubtle,
    borderRadius: 12, textAlign: 'center', fontSize: 20, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary,
    // Add border for clarity
    borderWidth: 1,
  },
  verifyBtn: {
    backgroundColor: Colors.primary, width: '100%', height: 50, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center', marginBottom: 24,
    shadowColor: Colors.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8, elevation: 4,
  },
  verifyBtnText: { color: Colors.onPrimary, fontSize: 16, fontFamily: 'Lexend_600SemiBold' },
  resendRow: { flexDirection: 'row', alignItems: 'center' },
  resendText: { fontSize: 14, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  resendLink: { fontSize: 14, fontFamily: 'SourceSans3_600SemiBold', color: Colors.primary },
});
